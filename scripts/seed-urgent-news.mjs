#!/usr/bin/env node
/**
 * seed-urgent-news — urgent-news triage for the personal finance agent.
 *
 * Run every ~10 minutes by the self-host cron loop. Scans the finance
 * news accumulator for stories that appeared since the last scan, runs a
 * cheap keyword pre-filter (macro / geopolitics / portfolio tickers /
 * crash vocabulary), then sends the survivors to the LLM chain in ONE
 * batched call that returns a strict-JSON triage per story. Stories
 * judged urgent with enough confidence go straight to Telegram.
 *
 * The system prompt carries the geopolitical transmission chains from
 * context/ricerca-07 (Hormuz → oil/defense/airlines, Taiwan → semis,
 * tariffs → EU autos/forex, cyber → defense/cybersecurity) so direction
 * calls are chain-aware, not headline-literal.
 *
 * Env: AGENT_CONFIG, TELEGRAM_BOT_TOKEN, UPSTASH_REDIS_REST_URL/TOKEN,
 *      ANTHROPIC_API_KEY (or any llm-chain provider), AGENT_DRY_RUN=1,
 *      DIGEST_VARIANT (default finance), DIGEST_LANG (default en).
 */

import fs from 'node:fs';
import { loadEnvFile } from './_seed-utils.mjs';
import { readStoryTracksChunked } from './lib/story-track-batch-reader.mjs';
import { sendTelegram, escapeTelegramHtml } from './selfhost/telegram.mjs';
import llmChain from './lib/llm-chain.cjs';

const { callLLM } = llmChain;

loadEnvFile(import.meta.url);

const CONFIG_PATH = process.env.AGENT_CONFIG ?? '/config/agent.config.json';
const DRY_RUN = process.env.AGENT_DRY_RUN === '1';
const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL;
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;
const VARIANT = process.env.DIGEST_VARIANT ?? 'finance';
const LANG = process.env.DIGEST_LANG ?? 'en';

const CURSOR_KEY = 'agent:urgent:last-scan:v1';
const MAX_LLM_STORIES = 15;
const MIN_CONFIDENCE = 0.6;
const FIRST_RUN_LOOKBACK_MS = 30 * 60 * 1000;

// Keyword pre-filter (see context/sources.md §5). Lowercase substring match.
const URGENT_KEYWORDS = [
  // macro
  'fomc', 'federal reserve', 'fed ', 'rate cut', 'rate hike', 'powell', 'cpi', 'inflation',
  'payrolls', 'pce', 'recession', 'treasury yield', 'stagflation',
  // geopolitics
  'iran', 'hormuz', 'taiwan', 'escalation', 'strike', 'missile', 'sanction', 'export control',
  'export restriction', 'tariff', 'embargo', 'invasion', 'blockade',
  // sectors / supply chain
  'tsmc', 'cowos', 'hbm', 'semiconductor', 'chip', 'gpu', 'data center', 'rare earth',
  'uranium', 'enrichment', 'nuclear', 'smr',
  // crash vocabulary
  'selloff', 'sell-off', 'circuit breaker', 'halted', 'plunge', 'crash', 'margin call',
  'default', 'bankruptcy', 'downgrade',
];

async function redis(...args) {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) return null;
  try {
    const res = await fetch(`${UPSTASH_URL}/${args.map(encodeURIComponent).join('/')}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${UPSTASH_TOKEN}`, 'User-Agent': 'worldmonitor-urgent/1.0' },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    return (await res.json()).result;
  } catch {
    return null;
  }
}

async function redisPipeline(commands) {
  if (!UPSTASH_URL || !UPSTASH_TOKEN || commands.length === 0) return [];
  try {
    const res = await fetch(`${UPSTASH_URL}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${UPSTASH_TOKEN}`,
        'Content-Type': 'application/json',
        'User-Agent': 'worldmonitor-urgent/1.0',
      },
      body: JSON.stringify(commands),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

function flatToObject(flat) {
  const obj = {};
  if (!Array.isArray(flat)) return obj;
  for (let i = 0; i + 1 < flat.length; i += 2) obj[flat[i]] = flat[i + 1];
  return obj;
}

function localHour(tz) {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: 'numeric', hour12: false }).format(new Date()));
}

function buildKeywordSet(cfg) {
  const kws = [...URGENT_KEYWORDS];
  for (const p of cfg.portfolio ?? []) {
    kws.push(p.symbol.toLowerCase());
    if (p.label) kws.push(p.label.toLowerCase().split(' ')[0]);
  }
  for (const s of cfg.watchlist ?? []) kws.push(s.toLowerCase());
  // Company names that headlines actually use
  kws.push('nvidia', 'palantir', 'tesla', 'broadcom', 'mastercard', 'oracle', 'uber',
    'spacex', 'sandisk', 'meta', 'sony', 'netflix', 'google', 'alphabet', 'amazon',
    'apple', 'amd', 'lumentum', 'sofi', 'lockheed', 'intel', 'trump');
  return [...new Set(kws)];
}

function matchesKeywords(text, keywords) {
  const t = text.toLowerCase();
  return keywords.some((k) => t.includes(k));
}

const TRIAGE_SYSTEM = `Sei un analista di mercato che fa triage delle notizie per un investitore italiano.
Il suo portafoglio: NVDA, PLTR, TSLA, AVGO, MA, ORCL, UBER, USAR (terre rare), SNDK, UEC (uranio), META, SPCX (SpaceX), ETF su S&P500 IT / semiconduttori / AI. Watchlist: SONY, NFLX, GOOGL, AMZN, AAPL, TSM, AMD, LITE, SOFI, LMT, INTC.

Applica le CATENE DI TRASMISSIONE, non la lettura letterale del titolo:
- Escalation Iran/Hormuz/Mar Rosso → petrolio ↑, oro ↑, difesa ↑ (LMT), aerolinee ↓, risk-off su tech
- Tensione Cina-Taiwan / blocco → semiconduttori ↓↓ (NVDA, AVGO, TSM, AMD, SNDK, ETF semis), Intel può beneficiare
- Dazi / export control → forex per primo, supply chain tech ↓, terre rare USA ↑ (USAR), auto ↓ (TSLA dipende dal caso)
- Cyber / riarmo → difesa ↑ (LMT, PLTR), cybersecurity ↑
- Fed/macro: interpreta in base al regime (inflazione alta: dato forte = azioni ↓)

Una notizia è "urgent" SOLO se può muovere i mercati o i suoi titoli OGGI (annunci Fed, escalation militare, dazi nuovi, crolli, trimestrali shock, M&A, alt/stop produzione). Rumore, opinioni, recap e notizie vecchie NON sono urgenti.

Rispondi SOLO con JSON valido, un array con un oggetto per storia nello stesso ordine dell'input:
[{"id": <numero della storia>, "urgent": true/false, "tickersAffected": ["..."], "direction": "up"|"down"|"mixed", "confidence": 0.0-1.0, "whyItalian": "1-2 frasi in italiano"}]
Nessun testo fuori dal JSON.`;

async function triageWithLLM(stories) {
  const user = stories
    .map((s, i) => `${i}. [${s.severity ?? 'n/a'}] ${s.title}${s.description ? ` — ${s.description.slice(0, 200)}` : ''}`)
    .join('\n');
  const raw = await callLLM(TRIAGE_SYSTEM, `Storie delle ultime ore:\n${user}`, {
    maxTokens: 1500,
    temperature: 0.1,
  });
  if (!raw) return null;
  try {
    const cleaned = raw.replace(/^```(?:json)?\s*/m, '').replace(/\s*```\s*$/m, '').trim();
    const parsed = JSON.parse(cleaned);
    if (!Array.isArray(parsed)) return null;
    return parsed.filter(
      (t) => t && typeof t.id === 'number' && typeof t.urgent === 'boolean'
        && (!t.urgent || (typeof t.confidence === 'number' && typeof t.whyItalian === 'string')),
    );
  } catch (err) {
    console.warn(`[urgent] LLM triage JSON parse failed: ${err.message}`);
    return null;
  }
}

async function main() {
  const cfg = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  const tz = cfg.user?.timezone ?? 'Europe/Rome';
  const hour = localHour(tz);
  const [qStart, qEnd] = cfg.alerts?.quietHours ?? [0, 7];
  const inQuiet = qStart <= qEnd ? (hour >= qStart && hour < qEnd) : (hour >= qStart || hour < qEnd);
  if (inQuiet && !DRY_RUN) {
    console.log(`[urgent] Quiet hours (${qStart}-${qEnd}, now ${hour}) — skipping`);
    return;
  }

  const now = Date.now();
  const rawCursor = Number(await redis('GET', CURSOR_KEY));
  const cursor = rawCursor > 0 ? rawCursor : now - FIRST_RUN_LOOKBACK_MS;

  const accumulatorKey = `digest:accumulator:v1:${VARIANT}:${LANG}`;
  const hashes = await redis('ZRANGEBYSCORE', accumulatorKey, `(${cursor}`, '+inf');
  if (!Array.isArray(hashes) || hashes.length === 0) {
    console.log(`[urgent] No new stories since cursor (${new Date(cursor).toISOString()})`);
    await redis('SET', CURSOR_KEY, String(now));
    return;
  }
  console.log(`[urgent] ${hashes.length} new stories since ${new Date(cursor).toISOString()}`);

  const trackResults = await readStoryTracksChunked(hashes, redisPipeline, { log: console.warn });
  if (trackResults === null) {
    console.warn('[urgent] Story-track read failed — skipping this tick (cursor unchanged)');
    return;
  }

  const keywords = buildKeywordSet(cfg);
  const candidates = [];
  for (let i = 0; i < hashes.length; i++) {
    const track = flatToObject(trackResults[i]?.result);
    const title = track.title ?? '';
    if (!title) continue;
    const text = `${title} ${track.description ?? ''}`;
    if (!matchesKeywords(text, keywords)) continue;
    candidates.push({
      hash: hashes[i],
      title,
      description: track.description ?? '',
      severity: track.severity ?? '',
      link: track.link ?? '',
    });
  }
  console.log(`[urgent] ${candidates.length} candidates after keyword pre-filter`);

  if (candidates.length === 0) {
    await redis('SET', CURSOR_KEY, String(now));
    return;
  }

  // Dedup BEFORE the LLM call: stories already alerted don't burn tokens.
  const fresh = [];
  for (const c of candidates) {
    const r = await redis('SET', `agent:urgent:seen:${c.hash}`, '1', 'NX', 'EX', '86400');
    if (r === 'OK' || DRY_RUN) fresh.push(c);
  }
  if (fresh.length === 0) {
    console.log('[urgent] All candidates already triaged today');
    await redis('SET', CURSOR_KEY, String(now));
    return;
  }

  const batch = fresh.slice(0, MAX_LLM_STORIES);
  if (fresh.length > batch.length) {
    console.log(`[urgent] Capping LLM batch at ${MAX_LLM_STORIES} (of ${fresh.length})`);
  }

  const triage = await triageWithLLM(batch);
  if (!triage) {
    console.warn('[urgent] Triage unavailable (no LLM or bad JSON) — no alerts this tick');
    await redis('SET', CURSOR_KEY, String(now));
    return;
  }

  let sent = 0;
  for (const t of triage) {
    if (!t.urgent || (t.confidence ?? 0) < MIN_CONFIDENCE) continue;
    const story = batch[t.id];
    if (!story) continue;
    const dirIcon = t.direction === 'up' ? '📈' : t.direction === 'down' ? '📉' : '↕️';
    const tickers = Array.isArray(t.tickersAffected) && t.tickersAffected.length > 0
      ? ` ${dirIcon} ${t.tickersAffected.slice(0, 6).join(', ')}`
      : '';
    const msg =
      `🚨 <b>URGENTE</b>${tickers}\n` +
      `${escapeTelegramHtml(story.title)}\n\n` +
      `${escapeTelegramHtml(t.whyItalian)}` +
      (story.link ? `\n\n<a href="${escapeTelegramHtml(story.link)}">Fonte</a>` : '');
    if (await sendTelegram(cfg, msg, { label: 'urgent' })) sent += 1;
  }

  await redis('SET', CURSOR_KEY, String(now));
  console.log(`[urgent] Done: ${sent} urgent alert(s) sent from ${batch.length} triaged`);
}

main().catch((err) => {
  console.error('[urgent] Fatal:', err);
  process.exitCode = 1;
});
