#!/usr/bin/env node
/**
 * seed-price-alerts — realtime price-move alerts for the personal finance agent.
 *
 * Run every ~5 minutes by the self-host cron loop. For every symbol in the
 * config watchlist + portfolio it fetches a quote (Finnhub for US symbols,
 * Yahoo chart for EU/UCITS listings via `yahooSymbol`), compares the move
 * against the configured thresholds and — when one trips — asks the LLM
 * chain for a short Italian "why is it moving" note built on recent
 * headlines, then sends a Telegram message directly.
 *
 * Triggers:
 *   A) |change vs previous close| >= alerts.vsPrevClosePct
 *   B) |change vs today's first observed price| >= alerts.intradayMovePct
 *
 * Dedup: one alert per symbol/day/severity-bucket (Redis SET NX EX), so an
 * escalating move re-alerts at the next threshold multiple.
 *
 * Env: AGENT_CONFIG (default /config/agent.config.json), TELEGRAM_BOT_TOKEN,
 *      FINNHUB_API_KEY (optional), UPSTASH_REDIS_REST_URL/TOKEN,
 *      ANTHROPIC_API_KEY (or any llm-chain provider), AGENT_DRY_RUN=1 to
 *      print instead of sending.
 */

import fs from 'node:fs';
import { loadEnvFile, CHROME_UA, sleep, parseYahooChart } from './_seed-utils.mjs';
import { fetchYahooJson } from './_yahoo-fetch.mjs';
import { escapeTelegramHtml } from './_digest-markdown.mjs';
import llmChain from './lib/llm-chain.cjs';

const { callLLM } = llmChain;

loadEnvFile(import.meta.url);

const CONFIG_PATH = process.env.AGENT_CONFIG ?? '/config/agent.config.json';
const DRY_RUN = process.env.AGENT_DRY_RUN === '1';
const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL;
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;
const TELEGRAM_TOKEN = process.env.TELEGRAM_BOT_TOKEN ?? '';
const FINNHUB_KEY = process.env.FINNHUB_API_KEY ?? '';

function loadConfig() {
  return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
}

async function redis(...args) {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) return null;
  try {
    const res = await fetch(`${UPSTASH_URL}/${args.map(encodeURIComponent).join('/')}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${UPSTASH_TOKEN}`, 'User-Agent': 'worldmonitor-price-alerts/1.0' },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    return (await res.json()).result;
  } catch {
    return null;
  }
}

function localHour(tz) {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: 'numeric', hour12: false }).format(new Date()));
}

function localDay(tz) {
  // 1 = Monday ... 7 = Sunday
  const wd = new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short' }).format(new Date());
  return { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[wd] ?? 0;
}

function localDateStamp(tz) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: tz }).format(new Date()).replaceAll('-', '');
}

function shouldRun(cfg) {
  const tz = cfg.user?.timezone ?? 'Europe/Rome';
  const hour = localHour(tz);
  const [qStart, qEnd] = cfg.alerts?.quietHours ?? [0, 7];
  const inQuiet = qStart <= qEnd ? (hour >= qStart && hour < qEnd) : (hour >= qStart || hour < qEnd);
  if (inQuiet) return { run: false, reason: `quiet hours (${qStart}-${qEnd}, now ${hour})` };
  if (cfg.alerts?.marketHoursOnly !== false) {
    const day = localDay(tz);
    // Mon-Fri, 09:00 local through 23:00 local: covers EU open to just after US close (CET/CEST).
    if (day > 5) return { run: false, reason: 'weekend' };
    if (hour < 9 || hour >= 23) return { run: false, reason: `outside market hours (now ${hour})` };
  }
  return { run: true };
}

function buildSymbolList(cfg) {
  const seen = new Set();
  const out = [];
  for (const p of cfg.portfolio ?? []) {
    const quoteSymbol = p.yahooSymbol ?? p.symbol;
    if (seen.has(quoteSymbol)) continue;
    seen.add(quoteSymbol);
    out.push({ symbol: p.symbol, quoteSymbol, label: p.label ?? p.symbol, held: true });
  }
  for (const s of cfg.watchlist ?? []) {
    if (seen.has(s)) continue;
    seen.add(s);
    out.push({ symbol: s, quoteSymbol: s, label: s, held: false });
  }
  return out;
}

async function fetchQuote(entry) {
  const isUs = !entry.quoteSymbol.includes('.');
  if (isUs && FINNHUB_KEY) {
    try {
      const resp = await fetch(`https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(entry.quoteSymbol)}`, {
        headers: { 'User-Agent': CHROME_UA, 'X-Finnhub-Token': FINNHUB_KEY },
        signal: AbortSignal.timeout(10_000),
      });
      if (resp.ok) {
        const d = await resp.json();
        if (d.c && d.c !== 0) return { price: d.c, changePct: d.dp ?? 0, source: 'finnhub' };
      }
    } catch (err) {
      console.warn(`  [finnhub] ${entry.quoteSymbol}: ${err.message}`);
    }
  }
  try {
    const chart = await fetchYahooJson(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(entry.quoteSymbol)}`,
      { label: entry.quoteSymbol },
    );
    const parsed = parseYahooChart(chart, entry.quoteSymbol);
    if (parsed?.price) return { price: parsed.price, changePct: parsed.change ?? 0, source: 'yahoo' };
  } catch (err) {
    console.warn(`  [yahoo] ${entry.quoteSymbol}: ${err.message}`);
  }
  return null;
}

async function fetchHeadlines(entry) {
  const isUs = !entry.quoteSymbol.includes('.');
  if (isUs && FINNHUB_KEY) {
    try {
      const to = new Date().toISOString().slice(0, 10);
      const from = new Date(Date.now() - 2 * 86400_000).toISOString().slice(0, 10);
      const resp = await fetch(
        `https://finnhub.io/api/v1/company-news?symbol=${encodeURIComponent(entry.symbol)}&from=${from}&to=${to}`,
        { headers: { 'User-Agent': CHROME_UA, 'X-Finnhub-Token': FINNHUB_KEY }, signal: AbortSignal.timeout(10_000) },
      );
      if (resp.ok) {
        const items = await resp.json();
        if (Array.isArray(items) && items.length > 0) {
          return items.slice(0, 4).map((n) => n.headline).filter(Boolean);
        }
      }
    } catch { /* fall through to Google News */ }
  }
  try {
    const resp = await fetch(
      `https://news.google.com/rss/search?q=${encodeURIComponent(`${entry.symbol} stock`)}&hl=en-US&gl=US&ceid=US:en`,
      { headers: { 'User-Agent': CHROME_UA }, signal: AbortSignal.timeout(10_000) },
    );
    if (resp.ok) {
      const xml = await resp.text();
      // Only titles inside <item> blocks — the channel-level titles are
      // the feed's own name ("Google News"), not headlines.
      const titles = [...xml.matchAll(/<item>[\s\S]*?<title>(?:<!\[CDATA\[)?([^<\]]+)/g)]
        .map((m) => m[1].trim())
        .filter(Boolean);
      return titles.slice(0, 4);
    }
  } catch { /* no headlines */ }
  return [];
}

async function buildWhy(entry, quote, headlines, cfg) {
  const holding = entry.held
    ? "L'utente DETIENE questo titolo in portafoglio."
    : 'Titolo nella watchlist (nessuna posizione).';
  const system =
    'Sei un analista finanziario. Rispondi ESCLUSIVAMENTE in italiano, in 2-3 frasi asciutte, ' +
    'spiegando la causa più probabile del movimento di prezzo sulla base dei titoli di giornale forniti. ' +
    'Se le notizie non spiegano il movimento, dillo onestamente. Niente consigli di investimento, niente preamboli.';
  const user =
    `Titolo: ${entry.label} (${entry.symbol}). Movimento: ${quote.changePct > 0 ? '+' : ''}${quote.changePct.toFixed(2)}% oggi, prezzo ${quote.price}. ` +
    `${holding} Temi rilevanti per l'utente: ${(cfg.themes ?? []).join(', ')}.\n` +
    (headlines.length > 0 ? `Titoli recenti:\n${headlines.map((h) => `- ${h}`).join('\n')}` : 'Nessun titolo recente disponibile.');
  try {
    return await callLLM(system, user, { maxTokens: 300, temperature: 0.2 });
  } catch {
    return null;
  }
}

async function sendTelegram(cfg, html) {
  if (DRY_RUN) {
    console.log('[DRY RUN] Telegram message:\n' + html);
    return true;
  }
  const chatId = cfg.telegram?.chatId;
  if (!TELEGRAM_TOKEN || !chatId) {
    console.error('[price-alerts] TELEGRAM_BOT_TOKEN or telegram.chatId missing — cannot send');
    return false;
  }
  try {
    const resp = await fetch(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: html, parse_mode: 'HTML', disable_web_page_preview: true }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!resp.ok) {
      console.error(`[price-alerts] Telegram ${resp.status}: ${await resp.text()}`);
      return false;
    }
    return true;
  } catch (err) {
    console.error(`[price-alerts] Telegram send failed: ${err.message}`);
    return false;
  }
}

async function main() {
  const cfg = loadConfig();
  const tz = cfg.user?.timezone ?? 'Europe/Rome';
  const gate = shouldRun(cfg);
  if (!gate.run && !DRY_RUN) {
    console.log(`[price-alerts] Skipping run: ${gate.reason}`);
    return;
  }

  const vsClose = cfg.alerts?.vsPrevClosePct ?? 5.0;
  const intraday = cfg.alerts?.intradayMovePct ?? 3.0;
  const symbols = buildSymbolList(cfg);
  const day = localDateStamp(tz);
  console.log(`[price-alerts] Checking ${symbols.length} symbols (thresholds: ±${vsClose}% vs close, ±${intraday}% intraday)`);

  let alerts = 0;
  for (const entry of symbols) {
    const quote = await fetchQuote(entry);
    if (!quote) continue;

    // Track today's first observed price as the intraday baseline.
    const baseKey = `agent:price:baseline:${entry.quoteSymbol}:${day}`;
    let baseline = Number(await redis('GET', baseKey));
    if (!baseline) {
      await redis('SET', baseKey, String(quote.price), 'NX', 'EX', '86400');
      baseline = quote.price;
    }
    await redis('SET', `agent:price:last:${entry.quoteSymbol}`, String(quote.price), 'EX', '86400');

    const intradayPct = baseline ? ((quote.price - baseline) / baseline) * 100 : 0;
    const trippedClose = Math.abs(quote.changePct) >= vsClose;
    const trippedIntraday = Math.abs(intradayPct) >= intraday;
    if (!trippedClose && !trippedIntraday) continue;

    const drivingPct = trippedClose ? quote.changePct : intradayPct;
    const threshold = trippedClose ? vsClose : intraday;
    const bucket = Math.floor(Math.abs(drivingPct) / threshold);
    const dedupKey = `agent:price-alert:${entry.quoteSymbol}:${day}:${trippedClose ? 'c' : 'i'}${bucket}`;
    const fresh = await redis('SET', dedupKey, '1', 'NX', 'EX', '14400');
    if (fresh === null || fresh === undefined) {
      // Redis unavailable — still alert in dry-run, skip otherwise to avoid spam
      if (!DRY_RUN) continue;
    } else if (fresh !== 'OK') {
      continue; // already alerted this bucket today
    }

    const headlines = await fetchHeadlines(entry);
    const why = await buildWhy(entry, quote, headlines, cfg);

    const dir = drivingPct >= 0 ? '🟢' : '🔴';
    const sign = drivingPct >= 0 ? '+' : '';
    const kind = trippedClose ? 'oggi' : 'intraday';
    const holdTag = entry.held ? ' · <b>in portafoglio</b>' : ' · watchlist';
    let msg =
      `${dir} <b>${escapeTelegramHtml(entry.label)}</b> (${escapeTelegramHtml(entry.symbol)}) ` +
      `${sign}${drivingPct.toFixed(2)}% ${kind} — prezzo ${quote.price}${holdTag}`;
    if (why) msg += `\n\n${escapeTelegramHtml(why)}`;
    if (headlines.length > 0) msg += `\n\n📰 ${escapeTelegramHtml(headlines[0])}`;

    if (await sendTelegram(cfg, msg)) alerts += 1;
    await sleep(300);
  }

  console.log(`[price-alerts] Done: ${alerts} alert(s) sent`);
}

main().catch((err) => {
  console.error('[price-alerts] Fatal:', err);
  process.exitCode = 1;
});
