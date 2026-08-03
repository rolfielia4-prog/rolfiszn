# Ricerca 6 — API dati di mercato per l'agente self-hosted (Gemini Deep Research, 2026-08)

> Report dell'utente. Requisiti: quote ogni 5 min per ~25 azioni US + 4 ETF UCITS EU (Xetra/Borsa Italiana),
> news per ticker, calendario earnings/macro, budget ≤50€/mese, IP da VPS/datacenter.

## Vincoli strutturali chiave

- **Dati EU real-time = licenze di borsa** (15-50€/mese per borsa anche non-professional) → soluzione standard: **dati ritardati di 15 minuti**, tecnicamente ininfluenti per campionamento a 5 min non-HFT
- **Polling 5 min su ~30 strumenti ≈ >10.000 chiamate/giorno** → servono batch e limiti generosi
- **IP datacenter**: soluzioni non ufficiali (yfinance/scraping) = 403/429 e ban; servono API REST ufficiali con token

## Confronto provider (stato 2026)

| Provider | Costo min. per EU | Limiti | Xetra/Borsa Ita (ETF) | News per ticker | Note |
|---|---|---|---|---|---|
| **EODHD** | ~27€ (29,99$ "EOD+Intraday All World Extended") | **100.000 req/giorno, 1.000/min** | ECCELLENTE (QDVE.XETRA ecc., 15-min delay, intraday 1 min) | inclusa | 60+ borse, 20k ETF; server MCP ufficiale e OpenAPI per agenti LLM |
| Twelve Data | ~73€ (Grow 79$) | crediti; batch moltiplica i costi | parziale — **Borsa Italiana (MTAA) esclusa** dai flussi intraday | endpoint press release | design REST/WS ottimo ma inadatto qui |
| Finnhub | >50€ (moduli separati) | free: 300/g, 60/min, WS 50 simboli | solo con piani premium (free = solo USA) | ECCELLENTE (con sentiment) | free tier ottimo per news/insider/IPO USA |
| FMP | ~45€ | illimitato su premium | buona ma lacune sui volumi ETF EU minori | integrata | fortissimo sui fondamentali (30 anni bilanci, transcript) |
| Alpha Vantage | ~46€ (49,99$) | free ridotto a 25/giorno | scarsa/incoerente su EU | limitata | sconsigliata |
| Polygon → "Massive" | 99$ | — | ASSENTE (solo USA) | — | rebrand fine 2025, tier Starter dismesso |
| IEX Cloud | — | — | — | — | cessato/assorbito |
| yfinance (non ufficiale) | 0 | nessuno formale | alta finché non bannati | no | **insostenibile da VPS in produzione** (403, ban IP, JSON mutevoli) |

## Costi X/Twitter (se necessario)

| Canale | Modello | Costo/1.000 tweet |
|---|---|---|
| API X ufficiale | pay-per-use a crediti | ~5$ |
| Sorsa API | flat (Pro 199$/mese) | ~0,02$ |
| Apify (apidojo) | pay-per-result | ~0,40$ |
| Bright Data | per record | ~1,50$ |

## Fonti gratuite complementari (raccomandate dal report)

| Fonte | Strumento | Costo | Limiti |
|---|---|---|---|
| Eventi societari USA (8-K, 10-Q, earnings) | EdgarTools su SEC EDGAR | gratis | solo email nello User-Agent |
| Macro Fed (FOMC) | RSS `federalreserve.gov/feeds` + NLP | gratis | polling locale |
| CPI/NFP | API BLS v2 con key | gratis | 500 chiamate/giorno |
| News generali | RSS WSJ/CNBC/FT/MarketWatch | gratis | — |

## Raccomandazione finale del report

**EODHD (~27€/mese) come spina dorsale prezzi** (USA real-time/near-real-time + UCITS EU a 15 min con suffisso .XETRA, news per ticker, earnings calendar) **+ strato gratuito**: EdgarTools (eventi societari), RSS Fed + BLS API (macro), RSS testate. Totale ~27€/mese, 45% del budget libero, immune ai ban IP da VPS.

## Note di incrocio con l'architettura World Monitor (mie, non del report)

- Il repo usa già Yahoo (query1) + Finnhub: da VPS il rischio ban Yahoo è reale come dice il report,
  MA la mia verifica diretta (2026-08-03, vedi ricerca-verifica-claude.md) mostra che query1 con UA browser
  funziona; il fallback esistente `_yahoo-fetch.mjs` + relay mitiga. EODHD può entrare come provider
  aggiuntivo/primario per gli ETF UCITS se Yahoo si dimostra instabile dal VPS Hostinger.
- Finnhub free (300/g) basta per le quote US del portfolio a 5 min SOLO in batch ridotti: 25 simboli × 78 run/giorno
  = ~1.950 chiamate → serve la key a pagamento o priorità Yahoo per gli US. Da decidere in Fase 1 coi test dal VPS.
