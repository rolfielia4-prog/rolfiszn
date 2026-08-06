# SOURCES — Sintesi consolidata delle fonti per l'agente (v2, 2026-08-06)

> Prodotto incrociando le ricerche Gemini 1-7, 9 + bonus (`ricerca-0*.md`) con le verifiche live (`ricerca-verifica-claude.md`).
> Stato: manca solo la ricerca 8 (calendario eventi societari del portfolio); prompt già fornito all'utente, non bloccante.
> Questo file è l'input diretto per: feed della variante finance (`server/worldmonitor/news/v1/_feeds.ts`),
> `themes`/keyword del config, scelta API, prompt del triage urgenze e del radar opportunità.

## 1. API dati (decisione)

- **Finnhub FREE** (key gratuita): quote real-time USA `/quote`, news per ticker `/company-news`, calendario earnings `/calendar/earnings` — copre tutte le azioni US di portfolio+watchlist
- **EODHD All World, €19,99/mese**: quote ETF UCITS su Xetra (QDVE.DE→`QDVE.XETRA` ecc.), delayed 15-20 min, 100k call/giorno — unico costo fisso dati
- **Yahoo query1** (UA browser): fallback best-effort con backoff; il repo ha già `_yahoo-fetch.mjs` + relay
- **BLS API v2** (key gratuita, 500/g): CPI `CUUR0000SA0`, disoccupazione `LNS14000000`, NFP `CES0000000001`
- **SEC EDGAR** (gratis, UA con email, ≤10 req/s): 8-K/Form 4/13F via RSS Atom + `data.sec.gov` XBRL
- Conversione EUR: `EURUSD=X` su Yahoo (USD per 1 EUR → dividere) o cambio EODHD
- Telegram Bot API: gratis (1 msg/s per chat — ok)

## 2. Feed RSS per la variante finance (tutti VERIFICATI da IP datacenter salvo indicazione)

### Fonti primarie ufficiali (priorità massima, latenza zero)
| Feed | URL |
|---|---|
| Fed press (FOMC statement/minutes) | `https://www.federalreserve.gov/feeds/press_all.xml` |
| Fed speeches (FedSpeak) | `https://www.federalreserve.gov/feeds/speeches.xml` |
| SEC press releases | `https://www.sec.gov/news/pressreleases.rss` |
| SEC EDGAR latest filings | `https://www.sec.gov/cgi-bin/browse-edgar?action=getcurrent&output=atom` |
| Casa Bianca | `https://www.whitehouse.gov/feed/` |
| BCE press | `https://www.ecb.europa.eu/rss/press.html` |
| **Trump Truth Social** | `https://trumpstruth.org/feed` (real-time verificato; backup: JSON CNN `https://ix.cnn.io/data/truth-social/truth_archive.json`) |

### Stampa finanziaria veloce (gratuita, bot-friendly)
| Feed | URL | Nota |
|---|---|---|
| CNBC top news | `https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100003114` | NON usare l'URL cnbc.com/id/... (403 da datacenter) |
| MarketWatch top | `https://feeds.content.dowjones.io/public/rss/mw_topstories` | |
| Yahoo Finance | `https://finance.yahoo.com/news/rssindex` | aggregatore, molto rumore → filtri ticker |
| Benzinga | `https://feeds.benzinga.com/benzinga` | upgrade/downgrade, velocissimo |
| Investing.com | `https://www.investing.com/rss/news.rss` | calendario macro globale |
| Reuters (proxy) | `https://news.google.com/rss/search?q=site:reuters.com+when:1d&hl=en-US&gl=US&ceid=US:en` | RSS nativo Reuters MORTO |
| WSJ markets (solo titoli) | `https://feeds.a.dj.com/rss/RSSMarketsMain.xml` | paywall: trigger sul titolo |
| Google News per ticker | `https://news.google.com/rss/search?q={TICKER}+stock&hl=en-US&gl=US&ceid=US:en` | fallback universale per-ticker |

### Verticali di settore (mappati sul portfolio)
| Settore | Feed |
|---|---|
| Semiconduttori/AI | SemiAnalysis `https://semianalysis.substack.com/feed`; SemiEngineering `https://semiengineering.com/feed/`; EE Times `https://www.eetimes.com/tag/semiconductors/feed/` |
| Terre rare (USAR) | MINING.com `https://www.mining.com/feed/` |
| Uranio (UEC) | World Nuclear News `https://www.world-nuclear-news.org/rss.aspx`; IAEA `https://www.iaea.org/rss.xml` |
| Difesa (LMT) | Defense One `https://www.defenseone.com/rss/all/`; Breaking Defense `https://breakingdefense.com/feed/`; Defense News `https://www.defensenews.com/arc/outboundfeeds/rss/` |
| EV (TSLA) | Electrek `https://electrek.co/feed/`; InsideEVs `https://insideevs.com/rss/news/all/` |
| Pagamenti (MA, SOFI) | PYMNTS `https://www.pymnts.com/feed/`; Finextra `https://www.finextra.com/rss/news.aspx`; AltFi `https://www.altfi.com/rss` |
| Tech consumer | The Verge `https://www.theverge.com/rss/index.xml`; Ars Technica `http://feeds.arstechnica.com/arstechnica/index/` |

(I verticali non sono ancora stati testati singolarmente via curl — validarli con `scripts/validate-rss-feeds.mjs` in Fase 1/2.)

## 3. Social / X

- **twitterapi.io** (0,15$/1.000 tweet, prezzo verificato, no minimo): UNA ricerca batch `from:acct1 OR from:acct2 ...` ogni 5-10 min → ~5-20$/mese
- Account prioritari (di ~40 mappati in `ricerca-03-social-account.md`), primo batch consigliato:
  `@DeItaone` (headline terminali), `@NickTimiraos` (Fed whisperer), `@elonmusk`, `@unusual_whales`,
  `@mingchikuo`, `@dylan522p`, `@markgurman`, `@DivesTech`, `@Osinttechnical`, `@JavierBlas`,
  `@quakes99`, `@sdmoores`, `@sama`, `@LisaSu`, `@zerohedge`
- Nitter (`nitter.net/{user}/rss`): backup gratuito fragile
- Jensen Huang non ha social → 8-K NVDA via EDGAR

## 4. Calendario macro ricorrente (per gli orari del cron e le finestre "alta allerta")

| Evento | Quando | Impatto |
|---|---|---|
| NFP | primo venerdì del mese, 14:30 ora italiana (8:30 ET) | estremo |
| CPI | 10-15 del mese, 14:30 IT | estremo |
| PPI | giorno dopo il CPI, 14:30 IT | alto |
| FOMC | mercoledì 8x/anno, 20:00 statement + 20:30 conferenza IT | estremo |
| FOMC minutes | +3 settimane, 20:00 IT | medio-alto |
| PCE | ultima settimana del mese, 14:30 IT | alto |
| BCE | giovedì 8x/anno, 14:15 + 14:45 CET | estremo per EU |
| CPI Germania (Destatis) | 08:00 CET | alto |
| Aste Treasury 10Y/30Y | ~19:00 IT | medio-alto |
| GDP USA / Eurostat aggregato | — | BASSO: non generare alert |

## 5. Keyword per il pre-filtro urgenze (seed-urgent-news)

- Macro: `FOMC, Fed, rate cut, rate hike, Powell, CPI, inflation, payrolls, PCE, recession, yield, treasury`
- Geopolitica: `Iran, Hormuz, Taiwan, escalation, strike, missile, sanctions, export controls, tariff, dazi`
- Portfolio-specific: nomi+ticker delle 16 posizioni e 11 watchlist; `TSMC, CoWoS, HBM, data center capex, GPU`
- Terre rare/uranio: `rare earth, neodymium, uranium, enrichment, SMR, nuclear restart, Kazatomprom`
- Crash: `selloff, circuit breaker, halted, plunge, crash, margin call, VIX`
- Trump: qualunque item dal feed trumpstruth con keyword `tariff, China, Fed, chips, tax, war` → priorità alta

## 6. Segnali per il radar opportunità (seed-radar-opportunities)

- Triangolare ≥2 tra: accelerazione ricavi 3 trimestri, guidance alzata, 13F cluster buying, Form 4 open-market cluster,
  short interest alto + fondamentali in miglioramento, UOA call sweep, inserimento indici imminente
- Escludere: pre-revenue senza backlog, diluizione (SBC>FCF, ATM, convertibili tossici)
- Megatrend 2026 da coprire: nucleare/SMR, quantum (IONQ/QBTS/RGTI/SKYT), defense-tech (S-1 di Anduril/Helsing),
  periferia AI, biotech-AI — sempre col disclaimer che non è consulenza finanziaria
- Fonti gratuite: EDGAR (EdgarTools/RSS), OpenInsider, Finnhub free (IPO calendar, insider), Finviz screener

## 7. Costi ricorrenti stimati dell'agente

| Voce | Costo/mese |
|---|---|
| EODHD All World (ETF EU) | ~20 € |
| twitterapi.io (X batch) | ~5-20 $ |
| Claude API (digest orari + triage + radar) | variabile, stimati 10-30 € con Haiku/Sonnet mix; di più con Opus |
| VPS Hostinger | già posseduto |
| Finnhub, BLS, EDGAR, RSS, Telegram | 0 € |

## 8. Catene di trasmissione geopolitica → prezzi (dalla ricerca 7 — per il prompt del triage urgenze)

| Scenario | Effetti immediati (T0-T24h) | Ticker del portfolio toccati |
|---|---|---|
| Escalation Iran / Hormuz / Mar Rosso | petrolio ↑↑ (Soleimani: +4,4%), oro ↑, indici ↓ moderato; energia ↑, **difesa ↑**, aerolinee ↓↓ | LMT (watch) ↑; risk-off generale su tech |
| Cina-Taiwan / blocco navale | semiconduttori ↓↓↓ (stress test SOXX −50%, VIX 15→60), fabless senza produzione, memoria (HBM) ↑ relativa | NVDA, AVGO, LSMC, SNDK, QDVE ↓↓; TSM/AMD/INTC (watch); INTC può beneficiare come alternativa USA |
| Dazi / guerra commerciale | forex per primo (USD/CNY, USD/MXN), poi margini industriali; auto EU ↓↓ (Stellantis −14% su profit warning); terre rare cinesi ristrette → alternative USA ↑ | USAR ↑ (terre rare USA), TSLA (dazi/EV), MA (consumi), AAPL/tech supply chain ↓ |
| Cyber / guerra ibrida / riarmo | difesa ↑↑ strutturale (Rheinmetall +1000% dal 2022), cybersecurity ↑ (CIBR/PANW/CRWD), target colpiti ↓ | LMT (watch) ↑; PLTR ↑ (defense-tech) |
| Fed/macro (regime-dipendente) | "good news is bad news" in regime inflazione; hard-landing fear in regime recessione | tutto il portfolio (growth ad alta duration) |

Regola per il triage: le storie che attivano uno scenario vanno valutate CON la catena, non isolatamente
(es. "attacco a petroliera in Hormuz" → non è solo oil: difesa su, aerolinee giù, risk-off su tech).

## 9. Regime di volatilità (VIX) — nota per digest/radar

- VIX/VXV < 1 (contango): paura transitoria, i segnali rialzisti restano validi
- VIX/VXV > 1,0-1,25 (backwardation): panico sistemico → il digest deve segnalare il regime; il radar sospende le tesi aggressive
- Fase 3 eventuale: leggere ^VIX e ^VIX3M da Yahoo per calcolare il rapporto nel digest

## 10. Tool sentiment/UOA (dalla ricerca 9 — candidati Fase 3, NON nell'MVP)

| Tool | Uso | Costo |
|---|---|---|
| Unusual Whales | webhook UOA (sweep su ticker del portfolio) → alert | ~50$/mese |
| Quiver Quantitative | trade Congresso + Reddit storicizzato → input radar | ~30-50$/mese |
| Fintel | short interest/CTB → segnali squeeze e freno in stress | ~30-50$/mese |
| ApeWisdom | menzioni Reddit (lagging) | freemium — solo contesto |
| Gratuiti già usabili | EdgarTools/OpenInsider (Form 4 cluster buying), Finnhub insider | 0 |

Il radar cita già la metodologia (cluster buying, squeeze setup) usando le fonti gratuite.
