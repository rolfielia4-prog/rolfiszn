# Ricerca bonus — Mappatura fonti primarie + OSINT (Gemini Deep Research, 2026-08)

> Terzo documento caricato dall'utente insieme alle ricerche 7 e 9. In gran parte consolida le ricerche
> 1-2 (fonti primarie ufficiali) — qui si annotano SOLO i dettagli nuovi non già in `ricerca-01`/`sources.md`.

## Endpoint/dettagli nuovi rispetto alla ricerca 1

- **Fed via FRED/ALFRED**: `https://api.stlouisfed.org/fred/source/releases?source_id=1&api_key=KEY` (release della Fed come sorgente FRED)
- **Fed press release JSON di terze parti**: `https://financialdata.net/api/v1/fed-press-releases` (comunicati FOMC già formattati JSON/Markdown)
- **BLS RSS specifico NFP**: `https://www.bls.gov/feed/empsit.rss` (⚠️ BLS blocca IP datacenter — usare API v2)
- **BEA RSS**: `https://apps.bea.gov/rss/bea_news_rss.xml`; API: `https://apps.bea.gov/api/data?&UserID=KEY&method=GetData`
- **Treasury yield curve**: aggiornata quotidianamente ~15:30 EST; aste 13:00 EST, metrica chiave bid-to-cover
- **SEC EDGAR submissions API**: `https://data.sec.gov/submissions/CIK{numero}.json`
- **White House RSS** (variante briefing-room): `https://www.whitehouse.gov/briefing-room/feed/`
- **BCE SDMX**: `https://data.ecb.europa.eu/help/api/overview`; **Eurostat RSS news**: `https://ec.europa.eu/eurostat/web/main/news/rss`

## Parsing 8-K per Item (dettaglio operativo utile)

- Item 1.01 = nuovi accordi materiali; Item 2.02 = pre-annuncio risultati; **Item 5.02 = dimissioni dirigenti → red flag ribassista immediato**
- Form 4: filtrare `Transaction Code: P` (acquisto open-market), ignorare assegnazioni di opzioni

## Interpretazione regime-dipendente dei dati macro

- "Good news is bad news": in regime di paura-inflazione un NFP forte = azioni giù (Fed più restrittiva);
  in regime di paura-recessione un NFP debole = azioni giù (hard landing). Il triage urgenze deve
  considerare il regime corrente, non solo il segno del dato.
- Revisioni PIL (Advance→Second→Third) muovono i pro-ciclici; PCE Core = metrica ufficiale Fed.

## Effetti di secondo ordine (caso di studio auto EU)

Dazi UE-Cina + terre rare + consumi cinesi deboli (quote lusso tedesco dal 25%→18%) + profit warning
a raffica = struttura short sugli OEM europei. Metodo: incrociare livello geostrategico + macro + micro.

## Nota di valutazione (mia)

Il documento ripropone in forma più operativa ciò che è già in `sources.md`; i punti sopra sono gli unici
delta. Le sezioni OSINT (FIRMS, ADS-B, Telegram) coincidono con la ricerca 7. Nessuna azione aggiuntiva
oltre a quelle già pianificate.
