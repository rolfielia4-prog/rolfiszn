# Decisioni di architettura — agente AI notizie finanziarie

> Esito del brainstorming del 2026-08-03. Questo file riassume le decisioni prese e le scoperte
> sul codice esistente. Il piano completo di implementazione è mantenuto nella sessione di lavoro.

## Requisiti dell'utente

- Aggiornamenti più volte al giorno: **digest orario** (ore attive ~7-23) + **alert urgenti immediati**
  (annunci Fed, escalation geopolitica, crolli, post di Trump market-moving)
- Analisi di impatto per titolo: una notizia farà salire o scendere un titolo? (bullish/bearish + confidenza)
- Monitoraggio costante dei prezzi di portfolio + watchlist, con alert sui movimenti significativi
- Scoperta di opportunità emergenti ("la prossima NVIDIA/Palantir")
- Consegna: **Telegram** (bot) + **dashboard web**; lingua: **italiano**
- Hosting: **VPS Hostinger**, docker-compose, single-user
- LLM: **Claude API** (budget non vincolante)

## Decisione principale: estendere World Monitor, non partire da zero

Questo repo (fork di koala73/worldmonitor) copre già ~80% dei requisiti:

- **Variante finance** (`src/config/variants/finance.ts`): 56 feed RSS finanziari, pannelli
  stock-analysis, daily-market-brief, markets, heatmap, fear-greed, macro-signals
- **Analisi per ticker** (`server/worldmonitor/market/v1/analyze-stock.ts`): segnale Buy/Sell 0-100,
  bullishFactors/riskFactors, consenso analisti, target price, overlay LLM con fallback deterministico
- **Prezzi**: Yahoo Finance + Finnhub (`server/worldmonitor/market/v1/_shared.ts`)
- **Pipeline notifiche multi-canale** (`scripts/seed-digest-notifications.mjs`): digest con dedup,
  clustering, prosa LLM, invio Telegram/email/Discord — ma accoppiata a Convex multi-tenant
- **Feed Trump Truth Social** già presente (`trumpstruth.org/feed` in `_feeds.ts`, solo variante full)

## Scoperta chiave: sganciare Convex con uno shim di 5 rotte

L'unico accoppiamento del cron digest con Convex sono 5 endpoint HTTP bearer-authenticated
(`/relay/digest-rules`, `/relay/entitlement`, `/relay/channels`, `/relay/user-preferences`,
`/relay/deactivate`). Un mini-server locale (`scripts/selfhost/convex-shim.mjs`, ~150 righe,
node:http puro) che serve queste rotte da `config/agent.config.json` fa girare l'intera pipeline
senza toccarla e senza account cloud (niente Convex, Clerk, Dodo).
Il `notification-relay.cjs` (realtime) usa invece il wire-protocol Convex vero → bypassato del
tutto: gli alert realtime (prezzi, notizie urgenti) sono nuovi seeder self-contained che inviano
Telegram direttamente con dedup su Redis.

## Architettura target (docker-compose su VPS)

| Servizio | Ruolo |
|---|---|
| worldmonitor | nginx + Node API, SPA buildata con `VITE_VARIANT=finance` (la dashboard) |
| redis | redis:7-alpine, volume persistente |
| redis-rest | shim REST compatibile Upstash (già in `docker/`) |
| convex-shim (NUOVO) | serve `/relay/*` da `config/agent.config.json` |
| agent-cron (NUOVO) | loop scheduler: price-alerts (5'), urgent-news (10'), digest+quotes (30'), portfolio P&L (giornaliero), radar opportunità (giornaliero) |

Fonte di verità: `config/agent.config.json` (montato, gitignored; example committato) — user/lingua/
timezone, telegram.chatId, cadenza digest, soglie alert (3% intraday, 5% vs chiusura), watchlist,
portfolio (con `yahooSymbol` per gli UCITS e `static` per SPCX), temi.

## Fasi

- **Fase 0 (in corso)**: ricerca fonti (9 ricerche Gemini Deep Research dell'utente + verifica
  parallela di Claude) → `context/sources.md` consolidato
- **Fase 1 MVP**: convex-shim, digest orario (patch `isDue()`), provider Claude nelle chain LLM
  (`scripts/lib/llm-chain.cjs` + `server/_shared/llm.ts`), seed-price-alerts.mjs, output italiano
  (`BRIEF_OUTPUT_LANGUAGE` + cache key con lingua), ticker mancanti in `shared/stocks.json`,
  `ARG VITE_VARIANT` nel Dockerfile, Dockerfile.agent + cron-loop.sh, servizi compose, docs
- **Fase 2**: seed-portfolio.mjs (P&L), seed-urgent-news.mjs, feed Trump nella variante finance,
  seed-radar-opportunities.mjs, estensione `ALLOWED_INSTRUMENTS` in seed-forecasts.mjs, basic-auth

## Rischi noti

- Rate-limit Yahoo da IP datacenter → Finnhub primario per US
- Ticker UCITS su Yahoo da verificare al deploy (QDVE.DE ecc. sono ipotesi)
- trumpstruth.org poco affidabile → nessun alert deve dipenderne
- Nuovi comandi Redis devono stare nell'allowlist di `docker/redis-rest-proxy.mjs`
- `stop_reason: 'refusal'` di Claude va gestito con fall-through alla chain provider
- Dashboard pubblica senza auth → basic-auth/firewall in Fase 2
- Build Vite richiede ≥4 GB RAM sul VPS
