# Ricerca di verifica parallela (Claude, 2026-08-03)

> Verifiche condotte con curl reali da questo ambiente (IP datacenter dietro proxy HTTPS) + ricerche web.
> Scopo: validare/correggere i report Gemini prima di consolidare `sources.md`.

## A. Ticker Yahoo Finance del portfolio — TUTTI VERIFICATI (chart API, 2026-08-03)

| Ticker Revolut | Simbolo Yahoo VERIFICATO | Borsa | Valuta | Fallback |
|---|---|---|---|---|
| QDVE | **QDVE.DE** | Xetra | EUR | QDVE.MU |
| AUM5 | **AUM5.DE** (Amundi S&P 500 **Swap** UCITS EUR Acc, LU1681048804) | Xetra | EUR | AUM5.MU |
| LSMC | **LSMC.DE** (LU1900066033) | Xetra | EUR | LSMC.MU |
| QAIU | **QAIU.DE** (IE0000XTDDA8) | Xetra | EUR | QAIU.MU (MAI .SW: quota in CHF) |
| USAR / SNDK / UEC | simboli US nudi | Nasdaq/NYSE Am. | USD | — |
| SPCX | **SPCX** (novità: IPO SpaceX su Nasdaq il 12/06/2026 a 135$; verificato 114,53$) | NasdaqGS | USD | confermare in-app il rapporto quote Revolut ↔ azioni |

- ⚠️ Il suffisso `.MI` (Borsa Italiana) NON esiste su Yahoo per questi ETF → usare sempre `.DE`
- `EURUSD=X` funziona (1.1513 = USD per 1 EUR): per USD→EUR **dividere** per il valore
- Header `User-Agent: Mozilla/5.0` necessario e sufficiente per query1.finance.yahoo.com
- L'endpoint search `v1/finance/search?q=TICKER` risolve correttamente i ticker → usabile per auto-discovery

## B. Truth Social / Trump — VERIFICATO

| Opzione | Stato | Note |
|---|---|---|
| `https://trumpstruth.org/feed` | **ALIVE, real-time** | RSS 2.0 valido, ultimo post di pochi minuti prima del test. Include `<truth:originalUrl>`/`originalId` (utili per dedup). Supporta `?start_date=`. **PRIMARIA** — smentisce la latenza 5-15 min ipotizzata dal report Gemini |
| `https://ix.cnn.io/data/truth-social/truth_archive.json` | **ALIVE** | 35k post, aggiornato ~5 min, ma file intero ~19 MB → solo backup con header condizionali |
| RSS nativo truthsocial.com/@realDonaldTrump.rss | DEAD da datacenter | 403 Cloudflare |
| "Truth API" ufficiale (Trump Media, dal 1/08/2026) | a pagamento | feed real-time per trading firm, prezzi non pubblici — non necessaria |

## C. X/Twitter — VERIFICATO

- **Nitter**: `nitter.net/elonmusk/rss` sorprendentemente FUNZIONA (post di oggi), ma la rete di istanze è quasi collassata → usabile solo come fonte gratuita fragile
- **RSSHub**: istanza pubblica morta; self-hosted richiede cookie di un account X (rischio ban) → evitare
- **API X ufficiale**: Basic 200$/mese ritirato per i nuovi; pay-per-use ~0,005$/lettura → costosa
- **Terzi (prezzi verificati oggi sui siti ufficiali)**: **twitterapi.io 0,15$/1.000 tweet** (no minimo, trial 1$) — RACCOMANDATA; socialdata.tools 0,20$/1.000
- Strategia consigliata: twitterapi.io con **search batch** (`from:elonmusk OR from:NickTimiraos OR ...`) ogni 5-10 min → stima 5-20$/mese per 10-20 account; nitter.net come backup gratuito
- (Il report Gemini citava Sorsa API a 0,02$/1k con piano da 199$/mese: conveniente solo ad altissimi volumi)

## D. Health check feed RSS core — VERIFICATO da IP datacenter

| Fonte | URL | Stato |
|---|---|---|
| Federal Reserve press | `https://www.federalreserve.gov/feeds/press_all.xml` | **ALIVE** (pubDate in CDATA) |
| SEC press release | `https://www.sec.gov/news/pressreleases.rss` | **ALIVE** |
| MarketWatch top | `https://feeds.content.dowjones.io/public/rss/mw_topstories` | **ALIVE** (item di oggi) |
| CNBC top news | `cnbc.com/id/100003114/...rss.html` | **403 Akamai da datacenter** → usare l'alternativa VERIFICATA: `https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100003114` |
| Yahoo Finance | `https://finance.yahoo.com/news/rssindex` | **ALIVE** |
| Reuters | qualsiasi RSS | **DEAD (confermato: nessun RSS pubblico nel 2026)** → proxy verificato: `https://news.google.com/rss/search?q=site:reuters.com+when:1d&hl=en-US&gl=US&ceid=US:en` (usare `site:`, non `allinurl:`) |
| BLS | `https://www.bls.gov/feed/news_release.rss` | **403 da IP datacenter** → usare API BLS v2 o proxy Google News `q=site:bls.gov` |
| Google News RSS | `https://news.google.com/rss/search?q=NVDA+stock&hl=en-US&gl=US&ceid=US:en` | **ALIVE** — pattern fallback universale; nota: i link sono redirect codificati |

### Correzioni ai report Gemini emerse dalla verifica

1. **Reuters**: i feed `feeds.reuters.com/*` citati nella ricerca 2 sono MORTI da anni → sostituire col proxy Google News
2. **trumpstruth.org**: latenza reale ≈ zero, non 5-15 min → il mirror gratuito basta, niente scraper Apify necessario per l'MVP
3. **CNBC**: serve l'URL `search.cnbc.com` dal VPS (il classico `cnbc.com/id/...` è bloccato da Akamai per IP datacenter)
4. **BLS RSS**: bloccato da datacenter → API v2 (già prevista) è la via giusta
5. **Nitter**: non del tutto morto (nitter.net vive), ma inaffidabile → solo backup

## E. API dati di mercato (verifica del terzo agente)

_(sezione in attesa: copertura EU/UCITS e prezzi 2026 di Finnhub, Alpha Vantage, Twelve Data, EODHD, FMP, Polygon; affidabilità Yahoo da datacenter; limiti Telegram Bot API)_
