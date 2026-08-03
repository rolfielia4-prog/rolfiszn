# Ricerca 5 — Individuare "la prossima NVIDIA/Palantir" (Gemini Deep Research, 2026-08)

> Report dell'utente. Metodologie istituzionali per scoprire multibagger prima del mercato,
> strumenti di monitoraggio e megatrend 2026. Input diretto per `seed-radar-opportunities.mjs`.

## Segnali anticipatori (da triangolare — mai singolarmente)

1. **Accelerazione dei ricavi (derivata seconda)**: crescita YoY che accelera per 3 trimestri consecutivi (es. 15%→25%→45%) = punto di flesso dell'adozione (pattern NVDA 2023)
2. **Earnings surprise + guidance ALZATA** (beat con guidance abbassata = trappola)
3. SaaS: **Rule of 40** (crescita% + margine FCF% ≥ 40) e **NRR > 120%**
4. **Cambio di narrativa** (pattern PLTR 2022→23: da consulenza gov a piattaforma AI): rilevabile via NLP su earnings call — densità crescente di termini come "commercializzazione", "adozione accelerata", "espansione margini"
5. **13F cluster buying**: più hedge fund growth aprono NEW positions sulla stessa mid/small cap nello stesso trimestre (ritardo fisiologico 45 gg)
6. **Form 4 insider buying**: SOLO acquisti open-market (non esercizi di opzioni); segnali forti: cluster di 3+ dirigenti, importi sproporzionati, first-time buyers
7. **Short squeeze setup**: short interest alto + fondamentali in accelerazione; metriche: days-to-cover, cost-to-borrow in impennata
8. **Unusual Options Activity**: sweep order su call OTM a breve scadenza → gamma squeeze meccanico
9. **Catalizzatori meccanici**: inserimento in indici (S&P 500/Russell/Nasdaq 100 → acquisti forzati dei passivi, prevedibile modellando le regole), IPO e scadenze lock-up (90-180 gg)

## Strumenti (con costi)

| Strumento | URL | Cosa monitora | API/RSS | Costo |
|---|---|---|---|---|
| **EdgarTools** | PyPI `edgartools` | XBRL, Form 4, 13F, 8-K → DataFrame; include server MCP | API Python nativa | GRATIS |
| WhaleWisdom | whalewisdom.com | 13F visivi, combined holdings, insider backtester | API (50 ticker/quarter base) | free base; Pro ~150$/trim |
| Dataroma | dataroma.com | portafogli 13F dei grandi gestori | no API | GRATIS |
| **OpenInsider** | openinsider.com | screener Form 4, cluster buys | no API, export | GRATIS |
| SEC RSS strutturati | sec.gov (structured-disclosure-rss) | filing ogni 10 min | RSS | GRATIS |
| Finviz | finviz.com | screener (Sales QoQ>30%, short>20%, insider) | no API | free (delayed); Elite 39$/mese |
| Finnhub | finnhub.io | prezzi, stime, insider sentiment, trade Congresso, calendario IPO | REST+WS | free 300/g; da ~50$/mese |
| Polygon/Massive | polygon.io | tick data USA | REST+WS | da 29$/99$/mese |
| Alpaca | alpaca.markets | dati gratuiti con conto trading | REST+WS 5 req/s | GRATIS |
| FedSpeak AI | GitHub `FedSpeak` | NLP hawkish/dovish su comunicati FOMC | RSS Fed | GRATIS (open source) |

## Megatrend 2026 e titoli citati

- **Nucleare/SMR come fuel dell'AI**: data center in GW, accordi hyperscaler-nucleare (già in portfolio: UEC)
- **Quantum computing** (2026 = possibile anno del flesso commerciale): IonQ (IONQ, trapped-ion), D-Wave (QBTS, annealing), Rigetti (RGTI, Ankaa-3 99,5% fidelity), SkyWater (SKYT, pick-and-shovel)
- **Defense-tech / spazio / robotica**: PLTR benchmark quotato (già in portfolio); Anduril (Series H $5B) e Helsing ($1.2B) private → monitorare S-1/IPO; esposizioni indirette: sensori, ottica, satcom
- **Periferia AI**: fornitori secondari oltre NVDA (test hardware, networking, raffreddamento)
- **Biotech-AI**

## Errori da evitare (negative screening per il radar)

1. **Story stock pre-revenue** (specie biotech/quantum): senza ricavi ripetibili = progetto scientifico dipendente dal cash burn; investire solo dopo proof-of-concept commerciale e backlog→fatturato
2. **Diluizione**: SBC che supera il FCF, convertibili tossici ("death spiral"), offerte ATM continue → il prezzo scende anche se la tecnologia funziona. Controllare la crescita delle outstanding shares
3. **Ignorare la Fed**: tassi = gravità dei DCF growth; comprare l'azienda giusta nel momento macro sbagliato = compressione multipli

## Implicazioni per l'agente

- `seed-radar-opportunities.mjs` deve: triangolare ≥2 segnali, escludere pre-revenue/diluitive, dichiarare il megatrend di appartenenza e i catalizzatori attesi
- Fonti dati implementabili gratis: EdgarTools/SEC RSS (13F, Form 4, 8-K), OpenInsider, Finnhub free (IPO calendar, insider sentiment)
- Il contesto macro (FOMC stance) va incluso nel prompt del radar come modificatore di rischio
