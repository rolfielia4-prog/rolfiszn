# Ricerca 9 — Sentiment retail, flussi anomali e alternative data (Gemini Deep Research, 2026-08)

> Report dell'utente. Strumenti 2026 per sentiment social, Unusual Options Activity, short interest,
> insider e flussi ETF, con valutazione del potere predittivo. Candidati per la Fase 3 dell'agente.

## Sentiment retail

| Strumento | Focus | Accesso | Costo | Giudizio |
|---|---|---|---|---|
| **Quiver Quantitative** | Reddit + dati alternativi (trade del Congresso, contratti gov, lobbying, Wikipedia views) | REST API con librerie Python | ~30-50$/mese | ALTO — il tracking del Congresso ha alfa documentato |
| ApeWisdom | menzioni/sentiment subreddit | REST API (solo polling) | freemium (0-30$) | BASSO — lagging: quando un ticker è in vetta il movimento è finito; utile solo per mean reversion / volatilità |
| StockTwits | cashtag, Bull/Bear ratio | API enterprise | 10.000-50.000$/mese | inaccessibile al retail |
| SwaggyStocks | meme stock WSB | nessuna API ufficiale | gratis | inadatto (scraping fragile) |
| Telethon/Telepathy (Telegram OSINT) | pump&dump micro-cap, canali crypto | Telegram Client API | gratis (open source) | MEDIO — richiede NLP robusto |

Nota: scraping diretto di Reddit non più praticabile (policy API); passare dagli aggregatori.

## Unusual Options Activity (UOA) e dark pool

Definizione UOA: Vol/OI > 1,25, volume ≥ 500 contratti, premio > 0,10$.

| Strumento | Punti di forza | Costo | Giudizio |
|---|---|---|---|
| **Unusual Whales** | sweeps, dark pool, gamma/delta exposure, trade dei politici; **webhook JSON personalizzabili** (perfetti per un agente) | ~50$/mese | GOLD STANDARD retail — distinguere sweep ripetuti su stesso strike (segnale pulito) da block singoli (rumore/hedging) |
| Cheddar Flow | UI per trader manuali | 85-99$/mese | subottimale per API |
| FlowAlgo | idem | ~149$/mese | subottimale |
| Barchart OnDemand | screener UOA + API REST/WS istituzionale | Premier ~30$/mese ma API senza ritardo = enterprise; piani economici hanno 15 min di delay | il delay uccide l'edge |

## Short interest / squeeze

| Strumento | Cosa dà | Costo | Note |
|---|---|---|---|
| **Fintel** | short interest stimato real-time, CTB, FTD, Short/Gamma Squeeze Score, API dev-friendly | ~30-50$/mese | segnale robusto con CTB in ascesa >50%; attenti ai falsi positivi (aziende shortate spesso a rischio reale) |
| Ortex | stime intraday eccellenti, alert | 80-100$+/mese | GUI-centrico, API retail limitata |

## Insider (Form 4) real-time

- **SEC-API (sec-api.io)** / Business Quant: parsing JSON dei filing in tempo reale (8-K/10-K/10-Q/Form 4), risoluzione CIK↔ticker, 50-100$/mese, WebSocket sui tier alti
- Segnale chiave: **cluster buying con Transaction Code "P"** (acquisti open-market simultanei di più dirigenti) — alfa documentato, prezioso su small/micro-cap senza opzioni liquide
- Alternativa gratuita già mappata (ricerca 5): EdgarTools + OpenInsider

## Filtro di regime (ribadito): VIX/VXV

- Contango (<1): accetta segnali rialzisti UOA/sentiment
- Backwardation (>1): OVERRIDE di ogni segnale rialzista, de-risking, Fractional Kelly, size ∝ 1/ATR
- Evitare decisioni direzionali nella finestra VIXperation (mercoledì VRO)

## Flussi ETF e integrazione geopolitica

- SMH/SOXX (semiconduttori) ↔ dinamica Taiwan (ricerca 7); ITA/difesa e XLE/energia ↔ OSINT militare (FIRMS, ADS-B)
- Auto EU (dazi/terre rare) → short strutturale su OEM europei nei momenti di escalation commerciale

## Stack raccomandato dal report (~100-150$/mese, Fase 3 dell'agente)

1. **Unusual Whales** (~50$) — webhook UOA → alert immediati su sweep anomali sui ticker del portfolio
2. **Quiver Quantitative** (~30-50$) — Congresso + Reddit storicizzato per il radar
3. **Fintel** (~30-50$) — short interest/CTB per segnali squeeze e per la difesa (disattivare short/logiche in stress)

## Decisione per l'agente

- **MVP/Fase 2: niente di tutto questo** — costi ricorrenti aggiuntivi e integrazione webhook rimandati.
- Il radar (`seed-radar-opportunities.mjs`) cita la metodologia (cluster buying, squeeze setup) usando le fonti GRATUITE già disponibili (EDGAR/EdgarTools, OpenInsider via ricerca 5).
- Fase 3 candidata: webhook Unusual Whales → nuovo seeder di alert UOA sui ticker del portfolio.
