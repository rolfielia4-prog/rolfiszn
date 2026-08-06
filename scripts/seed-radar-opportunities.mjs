#!/usr/bin/env node
/**
 * seed-radar-opportunities — evening "next NVIDIA/Palantir" radar for the
 * personal finance agent. Run once a day (evening, Europe/Rome).
 *
 * Reads the day's top stories from the finance accumulator, hands them to
 * the LLM chain with the discovery methodology distilled from
 * context/ricerca-05 and ricerca-09 (triangulate ≥2 signals, exclude
 * pre-revenue/dilutive names, 2026 megatrends) and produces 3-5 radar
 * items excluding tickers the user already holds. Persists the result and
 * sends an Italian evening Telegram message with a non-advice disclaimer.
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
const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL;
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;
const VARIANT = process.env.DIGEST_VARIANT ?? 'finance';
const LANG = process.env.DIGEST_LANG ?? 'en';

const RADAR_KEY = 'agent:radar:v1';
const MAX_STORIES = 70;
const DAY_MS = 24 * 60 * 60 * 1000;

async function redis(...args) {
  if (!UPSTASH_URL || !UPSTASH_TOKEN) return null;
  try {
    const res = await fetch(`${UPSTASH_URL}/${args.map(encodeURIComponent).join('/')}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${UPSTASH_TOKEN}`, 'User-Agent': 'worldmonitor-radar/1.0' },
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
        'User-Agent': 'worldmonitor-radar/1.0',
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

function buildRadarSystem(cfg) {
  const held = (cfg.portfolio ?? []).map((p) => p.symbol).join(', ');
  return `Sei un analista azionario alla ricerca della "prossima NVIDIA o Palantir": società quotate USA/EU
il cui potenziale non è ancora pienamente prezzato. Lavori per un investitore italiano che DETIENE GIÀ:
${held} (più ETF su S&P 500 IT, semiconduttori e AI) — NON proporre questi titoli.

Metodologia (applicala esplicitamente):
1. Cerca nelle notizie del giorno segnali di: accelerazione dei ricavi, guidance alzata, cambio di
   narrativa, cluster di insider buying, contratti governativi nuovi, inserimento in indici, capacità
   produttiva prenotata, colli di bottiglia a favore.
2. Una tesi è valida solo con ALMENO 2 segnali indipendenti.
3. ESCLUDI: società pre-revenue senza backlog, storie di pura hype, società in diluizione continua.
4. Megatrend 2026 prioritari: nucleare/SMR, quantum computing, defense-tech, periferia AI
   (networking/raffreddamento/memoria/test), terre rare e minerali critici, biotech-AI.
5. Se le notizie del giorno non supportano nessuna tesi solida, restituisci un array più corto o vuoto:
   meglio nessuna idea che un'idea debole.

Rispondi SOLO con JSON valido:
[{"name": "...", "ticker": "..." o null, "theme": "...", "thesisItalian": "2-3 frasi in italiano coi segnali osservati",
  "catalysts": "prossimi catalizzatori attesi", "horizon": "1-6 mesi"|"6-18 mesi", "confidence": 0.0-1.0}]
Massimo 5 elementi. Nessun testo fuori dal JSON.`;
}

async function main() {
  const cfg = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  const now = Date.now();

  const accumulatorKey = `digest:accumulator:v1:${VARIANT}:${LANG}`;
  const hashes = await redis('ZRANGEBYSCORE', accumulatorKey, String(now - DAY_MS), '+inf');
  if (!Array.isArray(hashes) || hashes.length === 0) {
    console.log('[radar] No stories in the last 24h — skipping');
    return;
  }

  const tracks = await readStoryTracksChunked(hashes, redisPipeline, { log: console.warn });
  if (tracks === null) {
    console.warn('[radar] Story-track read failed — skipping');
    return;
  }

  // Rank by the accumulator's own importance signal where present.
  const stories = [];
  for (let i = 0; i < hashes.length; i++) {
    const t = flatToObject(tracks[i]?.result);
    if (!t.title) continue;
    stories.push({
      title: t.title,
      description: (t.description ?? '').slice(0, 180),
      score: Number(t.currentScore ?? 0),
      mentions: Number(t.mentionCount ?? 1),
    });
  }
  stories.sort((a, b) => b.score - a.score || b.mentions - a.mentions);
  const top = stories.slice(0, MAX_STORIES);
  console.log(`[radar] ${top.length} top stories (of ${stories.length}) feed the scan`);

  const user =
    `Notizie di oggi (titolo — estratto):\n` +
    top.map((s, i) => `${i + 1}. ${s.title}${s.description ? ` — ${s.description}` : ''}`).join('\n');

  const raw = await callLLM(buildRadarSystem(cfg), user, { maxTokens: 1800, temperature: 0.3 });
  if (!raw) {
    console.warn('[radar] LLM unavailable — no radar today');
    return;
  }

  let items;
  try {
    const cleaned = raw.replace(/^```(?:json)?\s*/m, '').replace(/\s*```\s*$/m, '').trim();
    items = JSON.parse(cleaned);
    if (!Array.isArray(items)) throw new Error('not an array');
  } catch (err) {
    console.warn(`[radar] JSON parse failed: ${err.message}`);
    return;
  }

  const held = new Set((cfg.portfolio ?? []).map((p) => p.symbol.toUpperCase()));
  const valid = items
    .filter((it) => it && typeof it.name === 'string' && typeof it.thesisItalian === 'string')
    .filter((it) => !it.ticker || !held.has(String(it.ticker).toUpperCase()))
    .slice(0, 5);

  if (valid.length === 0) {
    console.log('[radar] No solid ideas today — staying silent (by design)');
    return;
  }

  await redis('SET', RADAR_KEY, JSON.stringify({ at: new Date().toISOString(), items: valid }), 'EX', '172800');

  const lines = [
    '🔭 <b>Radar opportunità — scan serale</b>',
    '',
    ...valid.flatMap((it, i) => [
      `${i + 1}. <b>${escapeTelegramHtml(it.name)}</b>${it.ticker ? ` (${escapeTelegramHtml(it.ticker)})` : ''} — ${escapeTelegramHtml(it.theme ?? '')}`,
      `${escapeTelegramHtml(it.thesisItalian)}`,
      `⏱ ${escapeTelegramHtml(it.horizon ?? 'n/d')} · fiducia ${Math.round((it.confidence ?? 0) * 100)}%${it.catalysts ? ` · catalizzatori: ${escapeTelegramHtml(it.catalysts)}` : ''}`,
      '',
    ]),
    '<i>Analisi automatica a scopo informativo — non è consulenza finanziaria.</i>',
  ];

  await sendTelegram(cfg, lines.join('\n'), { label: 'radar' });
  console.log(`[radar] Done: ${valid.length} idea(s) sent`);
}

main().catch((err) => {
  console.error('[radar] Fatal:', err);
  process.exitCode = 1;
});
