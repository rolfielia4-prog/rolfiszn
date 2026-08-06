# Ricerca 7 — Catene di trasmissione geopolitica → prezzi (Gemini Deep Research, 2026-08)

> Report dell'utente. Come gli shock geopolitici si propagano ai prezzi: sequenze, settori, casi storici,
> fonti OSINT. Input diretto per il prompt del triage urgenze (`seed-urgent-news.mjs`).

## Concetto base: Minaccia vs Atto (indice GPR di Caldara-Iacoviello)

- **GPR Threat** (minaccia): attrito persistente → comprime i multipli nei rialzi, spinge VIX/oro; potere predittivo SUPERIORE agli atti
- **GPR Act** (atto compiuto): catalizzatore di tail-risk → picchi di volatilità, collasso correlazioni, deflussi violenti

## Scenario 1 — Medio Oriente / Hormuz / Mar Rosso (caso Soleimani, gen 2020)

Sequenza T0→T24h:
1. **Prima ora**: petrolio su (Brent +4,4%, WTI +4,3%), safe haven su (oro/GLD +1,64%, yen, Treasury)
2. **Prima giornata**: indici giù moderatamente (S&P −0,7%, Nasdaq −0,8%); rotazione interna:
   - SU: energia (XOM, CVX, HAL +1,44%), **difesa (LMT, GD)** — rilevante: LMT è in watchlist
   - GIÙ: **aerolinee** (AAL fino a −4%, UAL) per il costo carburante
3. **Conflitti prolungati** (Mar Rosso 2024-25, >190 attacchi Houthi): transito Suez −57,5%, rotte +10-14 giorni via Buona Speranza → noli e assicurazioni marittime = indicatori anticipatori di inflazione

OSINT rapide: **NASA FIRMS** (`firms.modaps.eosdis.nasa.gov/api/area/` — anomalie termiche su Kharg Island/Abqaiq in minuti), AIS/**TankerTrackers**/MarineTraffic (spoofing AIS delle petroliere = segnale pre-embargo)

## Scenario 2 — Cina-Taiwan / semiconduttori (IL rischio del portfolio)

- TSMC: ~78% foundry pure-play, **92% dei nodi avanzati ≤7nm**; collo di bottiglia reale = packaging **CoWoS** (prenotato da NVDA/AMD con anni di anticipo)
- Catena: blocco/escalation → collasso fabless (NVDA, AMD, AAPL non possono produrre) → stress test: **SOXX −50%, VIX da 15 a 60+** → "supremazia della memoria" (SK Hynix >50% HBM, Samsung, Micron diventano arbitri)
- Hedge: multi-foundry (Intel Foundry, Samsung Taylor TX "turnkey", GlobalFoundries per nodi legacy); kill-switch remoto delle EUV ASML in caso di occupazione
- **Impatto diretto sul portfolio**: NVDA, AVGO, LSMC (ETF semiconduttori), SNDK, QDVE; watchlist TSM/AMD/INTC — un'escalation Taiwan è lo scenario peggiore per questo portfolio
- OSINT: ADS-B Exchange/Flightradar24 — codici militari (RCH/PLF/RRR), droni RQ-4 Global Hawk (Mode-S AE54B7/AE5421, callsign FORTE) ai margini dell'ADIZ; squawk 7700 in zona di crisi = allerta massima; NLP sui bollettini di esercitazione PLA

## Scenario 3 — Dazi / guerre commerciali

- Sequenza: annuncio → Forex per primo (USD/CNY, USD/MXN — MXN verso 19-21 in stress) → settimane/trimestri dopo: margini industriali, multithreaded sourcing, inflazione → Fed più restrittiva
- Caso Stellantis autunno 2024: profit warning (margini da ~10% a 5,5-7%, FCF −5/−10 mld) → **−13/−14,7% in una seduta**; auto EU strutturalmente vulnerabile (dipendenza Cina per batterie/terre rare + concorrenza BYD)
- Restrizioni cinesi su terre rare → **rilevante per USAR** (beneficiario USA) e per tutta la filiera
- OSINT: spike di 8-K con keyword "supply chain disruption/force majeure/tariff impact/export restriction" = termometro predittivo; Form 4 (vendite insider pre-dazi); comunicati FOMC per l'effetto inflattivo

## Scenario 4 — Cyber / guerra ibrida / riarmo

- Playbook Ucraina 2022: attacco Viasat KA-SAT 1h prima dell'invasione; wiper (HermeticWiper) + DDoS
- Effetti mercato: **difesa in rerating strutturale** (Rheinmetall +1000% dal 2022, margini EBIT >20% su munizionamento; Thales, Saab, Hensoldt) — watchlist LMT beneficia dello stesso tema; **cybersecurity de-correlata** (CIBR, PANW, CRWD, CAGR ~10%)
- OSINT: NetBlocks/IODA (cadute BGP = precursori), Telegram OSINT (Telethon/Telepathy: canali IT Army, Killnet — target DDoS, zero-day, wallet finanziamento)

## Filtro di regime: struttura a termine del VIX

- **Contango** (VIX/VXV < 1): paura transitoria → mean reversion, i dip si comprano
- **Backwardation** (VIX/VXV > 1,0-1,25): panico sistemico → REGIME SHIFT: ridurre beta, coprire, long volatilità
- Attenzione alla "VIXperation" (regolamento VRO del mercoledì): volatilità sintetica da hedging dei dealer, non vera paura
- Risk management: Fractional Kelly (Half/Quarter), size inversamente proporzionale all'ATR

## Uso nell'agente (deciso)

1. Le catene scenario→settori/ticker entrano nel SYSTEM PROMPT del triage urgenze: l'LLM riceve la mappa
   (Iran/Hormuz → petrolio↑ difesa↑ aerolinee↓; Taiwan → semis↓↓ memoria↑; dazi → auto EU↓ forex; cyber → difesa↑ cyber↑)
   e la applica alle storie del giorno per stimare direzione per ticker del portfolio.
2. VIX/VXV come contesto di regime nel digest (fase 3 eventuale: quote ^VIX e ^VIX3M da Yahoo).
3. OSINT FIRMS/ADS-B/AIS: fuori scope MVP (complessità alta), documentate come estensioni future.
