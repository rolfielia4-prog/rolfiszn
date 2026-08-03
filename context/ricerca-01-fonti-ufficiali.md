# Ricerca 1 — Fonti primarie ufficiali (Gemini Deep Research, 2026-08)

> Report dell'utente. Tesi: l'agente deve leggere le fonti primarie (Fed, SEC, BLS...) direttamente,
> bypassando la latenza redazionale della stampa. Dati distillati, tutti gli URL/orari conservati.

## Federal Reserve

| Fonte | URL pubblicazioni | RSS/API | Orari (ET) | Impatto |
|---|---|---|---|---|
| FOMC Statement + Dot Plot | federalreserve.gov/monetarypolicy/fomccalendars.htm | RSS: `https://www.federalreserve.gov/feeds/press_all.xml` | Mercoledì 14:00, 8x/anno (dot plot Mar/Giu/Set/Dic) | Estremo (+28,6% volatilità S&P) |
| Conferenza stampa Powell | idem | webcast streaming | Mercoledì 14:30 | Estremo (Q&A detta la chiusura) |
| FOMC Minutes | idem | stesso RSS press_all | 3 settimane dopo il meeting, 14:00 | Medio-alto |
| FedSpeak (discorsi membri) | federalreserve.gov/newsevents/speeches-testimony.htm | RSS: `https://www.federalreserve.gov/feeds/speeches.xml` | asincrono | Variabile, estremo se Chair |
| FRED (macro storico) | fred.stlouisfed.org | API: `https://api.stlouisfed.org/fred/series/observations` (key gratuita) | — | contesto/backtest |

## SEC EDGAR

| Fonte | RSS/API | Note operative |
|---|---|---|
| Latest filings | RSS/Atom: `https://www.sec.gov/cgi-bin/browse-edgar?action=getcurrent&output=atom` | aggiornato ogni 10 min, Lun-Ven 06:00-22:00 ET |
| Company Facts XBRL | `https://data.sec.gov/api/xbrl/companyfacts/CIK{cik}.json` | bilanci taggati in JSON |
| Form 8-K (eventi materiali) | EDGAR full-text search con filtri | impatto estremo, gap pre/after-market |
| Form 4 (insider) | idem | spesso pubblicati dopo le 16:00 ET |

Regole: max **10 req/s**, header **User-Agent con nome+email obbligatorio**, pena ban IP.
Libreria consigliata: **EdgarTools** (Python, open source) — XBRL → DataFrame.

## BLS (lavoro e inflazione)

API v2: `https://api.bls.gov/publicAPI/v2/timeseries/data/` — gratuita; con key registrata: 500 query/giorno, 50 serie/richiesta.

| Dato | Series ID | Quando (ET) | Impatto |
|---|---|---|---|
| CPI | `CUUR0000SA0` | 10-15 del mese, 8:30 | Estremo |
| NFP/occupazione | `CES0000000001`, disoccupazione `LNS14000000` | primo venerdì del mese, 8:30 | Estremo (+40,7% vol. Treasury) |
| PPI | `WPUFD4` | giorno dopo il CPI, 8:30 | Alto |

Nota tecnica: alle 8:30 ET i server BLS sono congestionati → exponential backoff obbligatorio.

## BEA

- **PCE** (metrica di inflazione preferita dalla Fed): ultima settimana del mese, 8:30 ET — impatto alto. API: `https://apps.bea.gov/api/data` (registrazione gratuita)
- **GDP**: fine mese, 8:30 ET — impatto BASSO (dato retrospettivo, spesso non-evento)

## U.S. Treasury (FiscalData)

- Risultati aste: `https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v1/accounting/od/auctions_query` (aste 11:30/13:00 ET; code d'asta sui 10-30Y → sell-off tech)
- Aste in programma: `.../od/upcoming_auctions`
- Daily Treasury Statement (liquidità TGA): `.../dts/operating_cash_balance` (16:00 ET)

## Casa Bianca / esecutivo

- Briefing Room RSS: `https://www.whitehouse.gov/feed/` — dazi, ordini esecutivi, sanzioni; orari imprevedibili, impatto alto e settoriale
- Federal Register (executive orders): API `https://www.federalregister.gov/api/v1/documents`

## Europa

| Fonte | RSS/API | Orari (CET) | Impatto |
|---|---|---|---|
| BCE decisioni | RSS: `https://www.ecb.europa.eu/rss/press.html` | Giovedì 14:15 (comunicato), 14:45 (conferenza), 8x/anno | Estremo su EUR e bancari |
| Eurostat HICP/PIL | API SDMX: ec.europa.eu/eurostat/web/main/data/web-services | 11:00 | Basso-medio (già scontato dai dati nazionali) |
| Destatis (Germania) CPI | RSS dal portale press | 08:00 | Alto (guida il DAX e i Bund) |
| INSEE (Francia) | API con token oauth gratuito | 08:45 | Medio-alto |

## Calendario mensile ricorrente (sintesi operativa per il cron dell'agente)

1. **Primo venerdì, 8:30 ET**: NFP → massima priorità
2. **10-15 del mese, 8:30 ET**: CPI → massima priorità; PPI il giorno dopo
3. **Mercoledì FOMC (8x/anno), 14:00+14:30 ET**: statement + conferenza → diff semantico vs comunicato precedente
4. **Fine mese, 8:30 ET**: PCE; giovedì BCE 14:15/14:45 CET; Destatis 08:00, INSEE 08:45 CET
5. Aste Treasury 10Y/30Y a rotazione (13:00 ET)

## Indicazioni per il design dell'agente

- Priorità NLP su 3 macroaree: NFP/CPI/PCE, diff semantici FOMC/BCE, form SEC 8-K/13F/Form 4
- Ignorare: GDP USA, Eurostat aggregato (già prezzati)
- Difese: rate-limit compliance (SEC 10 req/s, BLS 500/g), backoff esponenziale alle 8:30 ET
