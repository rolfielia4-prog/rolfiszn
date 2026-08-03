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

## E. API dati di mercato — VERIFICATO (pagine pricing ufficiali, 2026-08-03)

Fabbisogno: 29 strumenti ogni 5 min ≈ 2.800-4.000 chiamate/giorno in orario di mercato (senza batch).

| Provider | Free tier | EU/UCITS (Xetra + Borsa Ita) | News per ticker | Earnings cal. | Piani utili |
|---|---|---|---|---|---|
| **Finnhub** | **60 call/min, quote USA real-time GRATIS** | solo bundle a pagamento (Xetra sì, Borsa Ita non elencata) | `/company-news` GRATIS (società nordamericane) | `/calendar/earnings` GRATIS | bundle da 49,99$/mese (non servono) |
| **EODHD** | 20 call/g (inutile) | **All World €19,99/mese: XETRA e MI coperti, ETF inclusi, delayed 15-20 min, 100k call/g, 1.000/min** | inclusa in All World (5+5 call/ticker) | ⚠️ NON in All World (solo All-In-One €99,99) | All World €19,99 (€199/anno) |
| Twelve Data | 8 crediti/min | Xetra da Grow 29$/mese (EOD); **Borsa Italiana solo da Pro 99$** | non chiaro | sì | inadatto qui |
| Alpha Vantage | **25 req/giorno** | internazionale solo EOD, MI non confermata | NEWS_SENTIMENT | sì | sconsigliata |
| FMP | 250/g | globale solo su Ultimate (~139$) | sì | sì | fuori target |
| Polygon→Massive | 5/min EOD | **solo USA** | — | da Starter | fuori target |

- **Yahoo query1 da VPS/datacenter**: 429 frequenti, ban temporanei di ore, blocchi aggressivi su IP non residenziali (issue yfinance 2026) → solo fallback best-effort con backoff, MAI fonte primaria del polling. (Nota: dai miei test odierni via proxy funziona, ma la letteratura conferma instabilità da datacenter.)
- **Telegram Bot API**: gratuita e confermata; limiti ~30 msg/s globali, 1 msg/s per chat, 20 msg/min nei gruppi → ampiamente sufficiente per uso personale.

### Raccomandazione verificata (~20 €/mese)

| Esigenza | Fonte | Costo |
|---|---|---|
| Quote 25 azioni USA ogni 5 min | Finnhub `/quote` free (29 call/5min ≪ 60/min) | 0 € |
| News per ticker USA | Finnhub `/company-news` free | 0 € |
| Calendario earnings USA | Finnhub `/calendar/earnings` free | 0 € |
| Quote 4 ETF UCITS (QDVE/AUM5/LSMC/QAIU su Xetra) | **EODHD All World** (delayed 15-20 min — accettabile) | **€19,99/mese** |
| Fallback quote | Yahoo query1 con UA browser + backoff (+ relay esistente del repo) | 0 € |
| Notifiche | Telegram Bot API | 0 € |

Divergenza dal report Gemini (ricerca 6): Gemini raccomandava EODHD Extended a 29,99$ come spina dorsale unica;
la verifica mostra che **Finnhub free copre già USA quote+news+earnings in real-time**, quindi basta EODHD All World
base (€19,99) per i soli ETF EU → più economico e con dati USA migliori (real-time vs delayed).
