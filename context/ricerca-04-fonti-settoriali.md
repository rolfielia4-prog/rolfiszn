# Ricerca 4 — Fonti specializzate per i settori del portfolio (Gemini Deep Research, 2026-08)

> Report dell'utente. Fonti verticali che anticipano la stampa generalista, con RSS.
> Settori tarati sul portfolio: AI/semiconduttori, terre rare, uranio/nucleare, difesa, EV, pagamenti, tech consumer.

## 1. AI e semiconduttori (NVDA, AVGO, PLTR, LSMC, SNDK; watch: TSM, AMD, INTC, LITE)

| Fonte | RSS | Accesso | Cosa anticipa |
|---|---|---|---|
| **SemiAnalysis** (Dylan Patel) | `https://semianalysis.substack.com/feed` | freemium | TCO data center, capex hyperscaler, colli CoWoS — anticipa revisioni utili di mesi. GOLD STANDARD |
| DIGITIMES | `https://www.digitimes.com/rss/daily.xml` | paywall | supply chain asiatica, tagli ordini, rese nodi — settimane di anticipo |
| Semiconductor Engineering | `https://semiengineering.com/feed/` | gratuito | fattibilità roadmap (GAA, chiplet), fallimenti tecnologici |
| EE Times | `https://www.eetimes.com/tag/semiconductors/feed/` | gratuito | cicli inventario, SiC/GaN (rilevante anche per EV) |

## 2. Terre rare e minerali critici (USAR)

| Fonte | RSS | Accesso | Cosa anticipa |
|---|---|---|---|
| MINING.com | `https://www.mining.com/feed/` (esistono feed per singola commodity) | freemium | permessi, off-take, riserve strategiche USA, scioperi |
| Fastmarkets | podcast `https://feed.podbean.com/Fastmarkets-FastForward/feed.xml` | paywall (podcast gratis) | benchmark prezzi litio/cobalto/batterie → margini filiera |
| The Northern Miner | `https://www.northernminer.com/feed/` | paywall | junior mining, drill results, M&A |
| MiningMaven | `https://miningmaven.com/feed` | gratuito | micro-cap esplorative |

## 3. Uranio e nucleare (UEC)

| Fonte | RSS | Accesso | Cosa anticipa |
|---|---|---|---|
| World Nuclear News | `https://www.world-nuclear-news.org/rss.aspx` | gratuito | approvazioni reattori/SMR, arricchimento, domanda U3O8 |
| IAEA | `https://www.iaea.org/rss.xml` | gratuito | ispezioni, rischio paese sulla supply chain |
| World Nuclear Industry Status Report | `https://www.worldnuclearreport.org/spip.php?page=backend` | gratuito | antidoto all'ottimismo: ritardi cronici, decommissioning |

## 4. Difesa (watch: LMT)

| Fonte | RSS | Accesso | Cosa anticipa |
|---|---|---|---|
| Defense One | `https://www.defenseone.com/rss/all/` | gratuito | budget, audizioni Congresso, direttive tecnologiche |
| Breaking Defense | `https://breakingdefense.com/feed/` | gratuito | ipersoniche, NGAD, partnership cyber |
| Defense News | `https://www.defensenews.com/arc/outboundfeeds/rss/` | freemium | appalti, programmi |
| 19FortyFive | `https://www.19fortyfive.com/feed/` | gratuito | dottrina → riallocazioni budget prevedibili |

## 5. Veicoli elettrici (TSLA)

| Fonte | RSS | Accesso | Cosa anticipa |
|---|---|---|---|
| Electrek | `https://electrek.co/feed/` | gratuito | leak interni Tesla/Rivian/Lucid, margini |
| InsideEVs | `https://insideevs.com/rss/news/all/` | gratuito | immatricolazioni EU/Asia, quota mercato vs BYD |
| Bloomberg Hyperdrive | `https://feeds.bloomberg.com/hyperdrive/news.rss` | paywall | flussi capitale, IRA, JV minerarie |
| Green Car Reports | `https://www.greencarreports.com/rss/news` | gratuito | omologazioni, infrastruttura ricarica |

## 6. Pagamenti e fintech (MA; watch: SOFI)

| Fonte | RSS | Accesso | Cosa anticipa |
|---|---|---|---|
| PYMNTS | `https://www.pymnts.com/feed/` | freemium | dati proprietari spesa consumatori, BNPL → stress consumer prima dei dati ufficiali |
| Finextra | `https://www.finextra.com/rss/news.aspx` | gratuito | infrastrutture (ISO 20022), partnership banche-fintech |
| PaymentsSource / American Banker | `https://www.americanbanker.com/payments/feed` | paywall | contenziosi swipe fees → rischio V/MA |
| AltFi | `https://www.altfi.com/rss` | gratuito | open banking, neobank (rilevante per SOFI) |

## 7. Tech consumer (META, ORCL, UBER; watch: SONY, NFLX, GOOGL, AMZN, AAPL)

| Fonte | RSS | Accesso | Cosa anticipa |
|---|---|---|---|
| The Verge | `https://www.theverge.com/rss/index.xml` | gratuito | leak hardware, antitrust FTC, certificazioni FCC → ordini componentistica (anche SONY) |
| Ars Technica | `http://feeds.arstechnica.com/arstechnica/index/` | gratuito | benchmark reali vs marketing |
| Wired | `https://www.wired.com/feed/rss` | paywall | privacy/regolamentazione → rischio ad-tech (META, GOOGL) |
| Product Hunt | `https://www.producthunt.com/feed` | gratuito | adozione tool AI early-stage |

## Nota di integrazione

Il report raccomanda l'incrocio automatico multi-settore: es. FedSpeak hawkish + CPI alto → risk-off → 
impatti a cascata su SMR/nucleare (WNN), EV (Hyperdrive), terre rare (Fastmarkets), capex fonderie (DIGITIMES).
Questo è esattamente ciò che il triage LLM di seed-urgent-news e il digest devono modellare con i `themes` del config.
