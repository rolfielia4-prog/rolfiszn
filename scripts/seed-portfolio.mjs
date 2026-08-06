#!/usr/bin/env node
/**
 * seed-portfolio — daily portfolio valuation and P&L for the personal
 * finance agent. Run once a day (morning, Europe/Rome) by the cron loop.
 *
 * For every holding in config.portfolio it fetches a quote (Yahoo chart
 * via `yahooSymbol ?? symbol`, Finnhub fallback for US symbols), converts
 * USD prices to EUR via EURUSD=X (dividing: EURUSD is USD per 1 EUR),
 * computes per-position value / day change / weight, persists the snapshot
 * to Redis and sends an Italian morning summary on Telegram.
 *
 * P&L baseline: the first ever run stores agent:portfolio:baseline:v1;
 * until per-holding `costBasis` fields appear in the config, P&L is
 * measured against that baseline snapshot.
 *
 * Env: AGENT_CONFIG, TELEGRAM_BOT_TOKEN, FINNHUB_API_KEY (optional),
 *      UPSTASH_REDIS_REST_URL/TOKEN, AGENT_DRY_RUN=1.
 */

import fs from 'node:fs';
import { loadEnvFile, CHROME_UA, sleep, parseYahooChart } from './_seed-utils.mjs';
import { fetchYahooJson } from './_yahoo-fetch.mjs';
import { sendTelegram, escapeTelegramHtml } from './selfhost/telegram.mjs';

loadEnvFile(import.meta.url);

const CONFIG_PATH = process.env.AGENT_CONFIG ?? '/config/agent.config.json';
const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL;
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;
const FINNHUB_KEY = process.env.FINNHUB_API_KEY ?? '';

const SNAPSHOT_KEY = 'agent:portfolio:v1';
const BASELINE_KEY = 'agent:portfolio:baseline:v1';

async function redis(...args) {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) return null;
  try {
    const res = await fetch(`${UPSTASH_URL}/${args.map(encodeURIComponent).join('/')}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${UPSTASH_TOKEN}`, 'User-Agent': 'worldmonitor-portfolio/1.0' },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    return (await res.json()).result;
  } catch {
    return null;
  }
}

async function fetchQuote(quoteSymbol) {
  try {
    const chart = await fetchYahooJson(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(quoteSymbol)}`,
      { label: quoteSymbol },
    );
    const result = chart?.chart?.result?.[0];
    const parsed = parseYahooChart(chart, quoteSymbol);
    if (parsed?.price) {
      return { price: parsed.price, changePct: parsed.change ?? 0, currency: result?.meta?.currency ?? 'USD' };
    }
  } catch (err) {
    console.warn(`  [yahoo] ${quoteSymbol}: ${err.message}`);
  }
  // Finnhub fallback (US symbols only; USD)
  if (!quoteSymbol.includes('.') && FINNHUB_KEY) {
    try {
      const resp = await fetch(`https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(quoteSymbol)}`, {
        headers: { 'User-Agent': CHROME_UA, 'X-Finnhub-Token': FINNHUB_KEY },
        signal: AbortSignal.timeout(10_000),
      });
      if (resp.ok) {
        const d = await resp.json();
        if (d.c && d.c !== 0) return { price: d.c, changePct: d.dp ?? 0, currency: 'USD' };
      }
    } catch (err) {
      console.warn(`  [finnhub] ${quoteSymbol}: ${err.message}`);
    }
  }
  return null;
}

async function fetchEurUsd() {
  const q = await fetchQuote('EURUSD=X');
  // EURUSD=X is USD per 1 EUR; a sane range guard avoids a corrupt quote
  // silently mangling every USD position.
  if (q?.price && q.price > 0.5 && q.price < 2.5) return q.price;
  console.warn('[portfolio] EURUSD=X unavailable or out of range — falling back to 1.08');
  return 1.08;
}

function fmtEur(v) {
  return new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(v);
}

function fmtPct(v, signed = true) {
  const s = v >= 0 && signed ? '+' : '';
  return `${s}${v.toFixed(2)}%`;
}

async function main() {
  const cfg = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  const holdings = (cfg.portfolio ?? []).filter((p) => p.qty > 0);
  if (holdings.length === 0) {
    console.log('[portfolio] No holdings in config — nothing to do');
    return;
  }

  const eurUsd = await fetchEurUsd();
  console.log(`[portfolio] Valuing ${holdings.length} positions (EURUSD=${eurUsd})`);

  const rows = [];
  const failures = [];
  for (const p of holdings) {
    const quoteSymbol = p.yahooSymbol ?? p.symbol;
    const q = await fetchQuote(quoteSymbol);
    if (!q) {
      failures.push(p.symbol);
      console.warn(`[portfolio] NO QUOTE for ${p.symbol} (${quoteSymbol}) — excluded from totals this run`);
      continue;
    }
    const priceEur = q.currency === 'EUR' ? q.price : q.price / eurUsd;
    const value = priceEur * p.qty;
    rows.push({
      symbol: p.symbol,
      label: p.label ?? p.symbol,
      qty: p.qty,
      priceEur,
      value,
      changePct: q.changePct,
      costBasis: typeof p.costBasis === 'number' ? p.costBasis : null,
      currency: q.currency,
    });
    await sleep(200);
  }

  if (rows.length === 0) {
    console.error('[portfolio] Every quote failed — aborting without message');
    process.exitCode = 1;
    return;
  }

  const total = rows.reduce((s, r) => s + r.value, 0);
  for (const r of rows) r.weightPct = (r.value / total) * 100;
  // Day P&L approximated from each position's day change.
  const dayPnl = rows.reduce((s, r) => s + r.value - r.value / (1 + r.changePct / 100), 0);
  const dayPnlPct = (dayPnl / (total - dayPnl)) * 100;

  const snapshot = {
    at: new Date().toISOString(),
    eurUsd,
    total,
    dayPnl,
    positions: rows,
    failures,
  };
  await redis('SET', SNAPSHOT_KEY, JSON.stringify(snapshot), 'EX', '172800');

  // Baseline: first run ever stores it; later runs measure against it
  // unless every holding has an explicit costBasis.
  let baseline = null;
  const rawBaseline = await redis('GET', BASELINE_KEY);
  if (rawBaseline) {
    try { baseline = JSON.parse(rawBaseline); } catch { baseline = null; }
  }
  if (!baseline) {
    baseline = { at: snapshot.at, total, positions: Object.fromEntries(rows.map((r) => [r.symbol, r.value])) };
    await redis('SET', BASELINE_KEY, JSON.stringify(baseline));
    console.log('[portfolio] Baseline snapshot stored (first run)');
  }

  const sinceBaselinePnl = total - (baseline.total ?? total);
  const sinceBaselinePct = baseline.total ? (sinceBaselinePnl / baseline.total) * 100 : 0;

  const movers = [...rows].sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct)).slice(0, 3);
  const sorted = [...rows].sort((a, b) => b.value - a.value);

  const dayEmoji = dayPnl >= 0 ? '🟢' : '🔴';
  const lines = [
    `💼 <b>Portfolio — ${new Intl.DateTimeFormat('it-IT', { dateStyle: 'full', timeZone: cfg.user?.timezone ?? 'Europe/Rome' }).format(new Date())}</b>`,
    '',
    `Valore totale: <b>${fmtEur(total)}</b>`,
    `${dayEmoji} Oggi: ${fmtEur(dayPnl)} (${fmtPct(dayPnlPct)})`,
    `Dal ${baseline.at?.slice(0, 10) ?? 'baseline'}: ${fmtEur(sinceBaselinePnl)} (${fmtPct(sinceBaselinePct)})`,
    '',
    `<b>Top mover:</b> ${movers.map((m) => `${m.symbol} ${fmtPct(m.changePct)}`).join(' · ')}`,
    '',
    '<b>Posizioni:</b>',
    ...sorted.map((r) =>
      `${r.changePct >= 0 ? '🟢' : '🔴'} ${escapeTelegramHtml(r.symbol)} — ${fmtEur(r.value)} (${r.weightPct.toFixed(1)}%) ${fmtPct(r.changePct)}`,
    ),
  ];
  if (failures.length > 0) {
    lines.push('', `⚠️ Quote non disponibili per: ${failures.join(', ')} (escluse dal totale)`);
  }

  await sendTelegram(cfg, lines.join('\n'), { label: 'portfolio' });
  console.log(`[portfolio] Done: total ${fmtEur(total)}, day ${fmtPct(dayPnlPct)}, ${failures.length} failures`);
}

main().catch((err) => {
  console.error('[portfolio] Fatal:', err);
  process.exitCode = 1;
});
