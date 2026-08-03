#!/usr/bin/env node
/**
 * convex-shim — single-user replacement for the Convex /relay/* endpoints.
 *
 * The digest cron (scripts/seed-digest-notifications.mjs) and
 * scripts/lib/user-context.cjs talk to Convex exclusively through five
 * bearer-authenticated HTTP routes. In a self-hosted single-user
 * deployment this server answers those routes from a local JSON config
 * file instead, so no Convex/Clerk/Dodo account is needed.
 *
 * Routes served:
 *   GET  /relay/digest-rules      → one digest rule built from the config
 *   POST /relay/entitlement       → { tier: 99 }  (defeats PRO gating)
 *   POST /relay/channels          → [{ channelType:'telegram', verified, chatId }]
 *   POST /relay/user-preferences  → null (no personalisation blob)
 *   POST /relay/deactivate        → { ok: true } — logged loudly: it means
 *                                   Telegram rejected the chat id (403)
 *
 * Env:
 *   RELAY_SHARED_SECRET  required — same value the digest cron sends
 *   AGENT_CONFIG         path to agent.config.json (default /config/agent.config.json)
 *   SHIM_PORT            listen port (default 8787)
 *
 * Deliberately standalone (node:http only, no imports from the repo) so
 * upstream merges never touch it.
 */

import http from 'node:http';
import fs from 'node:fs';

const PORT = Number(process.env.SHIM_PORT ?? 8787);
const SECRET = process.env.RELAY_SHARED_SECRET ?? '';
const CONFIG_PATH = process.env.AGENT_CONFIG ?? '/config/agent.config.json';

if (!SECRET) {
  console.error('[convex-shim] RELAY_SHARED_SECRET not set — refusing to start');
  process.exit(1);
}

let cachedConfig = null;
let cachedMtimeMs = 0;

function loadConfig() {
  const stat = fs.statSync(CONFIG_PATH);
  if (!cachedConfig || stat.mtimeMs !== cachedMtimeMs) {
    cachedConfig = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    cachedMtimeMs = stat.mtimeMs;
    console.log(`[convex-shim] Config loaded from ${CONFIG_PATH}`);
  }
  return cachedConfig;
}

try {
  loadConfig();
} catch (err) {
  console.error(`[convex-shim] Cannot read config at ${CONFIG_PATH}: ${err.message}`);
  process.exit(1);
}

function digestRules(cfg) {
  const digest = cfg.digest ?? {};
  return [
    {
      userId: cfg.user?.id ?? 'selfhost',
      variant: digest.variant ?? 'finance',
      enabled: true,
      eventTypes: [],
      sensitivity: digest.sensitivity ?? 'all',
      channels: ['telegram'],
      digestMode: digest.mode ?? 'hourly',
      digestHour: digest.hour ?? 8,
      digestTimezone: cfg.user?.timezone ?? 'Europe/Rome',
      aiDigestEnabled: digest.aiDigestEnabled ?? true,
      lang: digest.lang ?? 'en',
      hourlyActiveHours: digest.activeHours ?? [7, 23],
      updatedAt: Date.now(),
    },
  ];
}

function channels(cfg) {
  const chatId = cfg.telegram?.chatId;
  if (!chatId || String(chatId).startsWith('REPLACE')) {
    console.warn('[convex-shim] telegram.chatId not configured — returning no channels');
    return [];
  }
  return [{ channelType: 'telegram', verified: true, chatId: String(chatId) }];
}

function send(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payload),
  });
  res.end(payload);
}

const server = http.createServer((req, res) => {
  const auth = req.headers.authorization ?? '';
  if (auth !== `Bearer ${SECRET}`) {
    send(res, 401, { error: 'unauthorized' });
    return;
  }

  const url = new URL(req.url, `http://localhost:${PORT}`);
  let cfg;
  try {
    cfg = loadConfig();
  } catch (err) {
    console.error(`[convex-shim] Config reload failed: ${err.message}`);
    send(res, 500, { error: 'config_unreadable' });
    return;
  }

  // Drain any request body before answering (POST routes ignore it,
  // except /relay/deactivate which we log).
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    const rawBody = Buffer.concat(chunks).toString('utf8');
    switch (url.pathname) {
      case '/relay/digest-rules':
        send(res, 200, digestRules(cfg));
        return;
      case '/relay/entitlement':
        send(res, 200, { tier: 99 });
        return;
      case '/relay/channels':
        send(res, 200, channels(cfg));
        return;
      case '/relay/user-preferences':
        send(res, 200, null);
        return;
      case '/relay/deactivate':
        console.error(
          `[convex-shim] DEACTIVATE requested (${rawBody}) — Telegram likely returned 403. ` +
          'Check TELEGRAM_BOT_TOKEN and telegram.chatId in the config. Channel stays active.',
        );
        send(res, 200, { ok: true });
        return;
      case '/health':
        send(res, 200, { ok: true });
        return;
      default:
        send(res, 404, { error: 'not_found' });
    }
  });
});

server.listen(PORT, () => {
  console.log(`[convex-shim] Listening on :${PORT} (config: ${CONFIG_PATH})`);
});
