# Ricerca 3 — Account social market-moving e come monitorarli (Gemini Deep Research, 2026-08)

> Report dell'utente. Stato 2026 dell'infrastruttura di monitoraggio social + lista account per categoria.

## Stato dell'infrastruttura di monitoraggio (2026)

- **Nitter**: definitivamente morto (token bloccati, browsing anonimo impossibile)
- **RSSHub pubblico per X**: IP bannati in poche ore; self-hosted richiede proxy residenziali + account fantasma → insostenibile
- **API X ufficiale**: pay-per-use ~0,005$/post letto, 0,010$/profilo, cap 2M letture/mese; tier legacy Basic/Pro dismessi → antieconomica per polling intensivo
- **API di terze parti per X** (la via consigliata):
  - **Sorsa API**: ~0,02$/1.000 tweet, piano Pro 199$/mese (100k richieste batch, 100 tweet/chiamata, 20 req/s)
  - **twitterapi.io**: ~0,15$/1.000 tweet
  - **Apify** actor `apidojo/twitter-scraper-lite`: ~0,40$/1.000 tweet
- **Truth Social**: nessuna API ufficiale; rendering JS lato client. Mirror RSS `trumpstruth.org` gratuito ma con latenza cache 5-15 min. Soluzione robusta: scraper headless Playwright su Apify (~5-10$/mese di compute)
- **Substack**: RSS nativo aggiungendo `/feed` all'URL
- **LinkedIn**: scraper autenticati (PhantomBuster/Apify), alto rischio ban → polling ≤1/ora
- **SEC EDGAR**: per i CEO "silenziosi" (es. Jensen Huang) il segnale è nei form 8-K, non sui social

## Account per categoria

### Politica USA
| Account | Piattaforma | Perché muove i mercati |
|---|---|---|
| @realDonaldTrump | Truth Social | dazi, energia, geopolitica, USD |
| @POTUS / @WhiteHouse | X | ordini esecutivi, sussidi, dazi |
| Segretario al Commercio | X | export control semiconduttori, Entity List |
| @SpeakerJohnson | X | budget, shutdown |
| @USTreasury | X + RSS | sanzioni OFAC, emissioni debito |

### Banche centrali
| Account | Piattaforma | Note |
|---|---|---|
| Fed press | RSS `federalreserve.gov/feeds/press_all.xml` | latenza zero |
| **Nick Timiraos** | X @NickTimiraos | "Fed whisperer" del WSJ — leak pilotati dal Board |
| Membri FOMC votanti 2026 | X @Austan_Goolsbee, @MaryDalyEcon | dissensi hawkish/dovish |
| Thomas Barkin (Richmond) | RSS Fed Richmond | votante 2026 |
| BCE | X @ecb @Lagarde | EUR/USD, DAX |
| BOJ | X @BOJ_Official + RSS | YCC, carry trade — rialzo inatteso = crollo globale |

### CEO tech
| Account | Piattaforma | Impatto |
|---|---|---|
| @elonmusk | X | TSLA, crypto, AI/robotica — polling alto, molto rumore |
| Jensen Huang | SEC EDGAR (CIK 0001045810) | NO social — monitorare 8-K NVDA |
| @sama (Altman) | X | OpenAI/MSFT/AAPL, regolamentazione AI |
| @LisaSu | X | AMD, data center, quote vs NVDA/INTC |
| @zuck | Threads/IG | Llama, capex GPU, advertising |
| @satyanadella | X + LinkedIn | Azure, OpenAI, enterprise AI |
| @tim_cook | X | ciclo iPhone, Apple Intelligence, Cina |
| @MichaelDell | X | server AI, domanda IT enterprise |
| @sundarpichai | X | Gemini, antitrust |

### Analisti / aggregatori / investitori
| Account | Piattaforma | Perché |
|---|---|---|
| @mingchikuo (Ming-Chi Kuo) | X | supply chain Apple — massima affidabilità |
| @markgurman | X | scoop Apple (Bloomberg) |
| @DivesTech (Dan Ives) | X | sentiment software/AI, target price |
| **@DeItaone (Walter Bloomberg)** | X | ritrasmette headline dai terminali in tempo zero — linfa vitale per breaking news |
| @BillAckman | X | tesi macro lunghe (richiede summarization LLM) |
| @michaeljburry | X | tesi ribassiste; cancella i post → salvare istantaneamente |
| @zerohedge | X | macro contrarian, molto seguito dagli algoritmi |
| @TheRoaringKitty | X | meme stock, gamma squeeze (post-immagine → serve vision) |
| @unusual_whales | X | flussi opzioni anomali, trade dei politici USA |

### Insider di settore (rilevanti per il portfolio)
| Account | Settore | Perché |
|---|---|---|
| @dnystedt (Dan Nystedt) | semiconduttori | dati export Taiwan, ecosistema TSMC |
| @dylan522p (Dylan Patel / SemiAnalysis) | semiconduttori | CoWoS, capex cloud — Substack con RSS |
| @PatrickMoorhead | hardware | server/datacenter |
| @ylecun | AI | direzione ricerca Meta |
| @AndrewYNg | AI | adozione enterprise |
| @demishassabis | AI/biotech | DeepMind, AGI |
| @quakes99 (John Quakes) | uranio | mercato spot, utility |
| @UraniumInsider (Justin Huhn) | uranio | miniere, riavvii, Kazakistan |
| @BambroughKevin | uranio/macro | tesi nucleare-datacenter |
| @sdmoores (Simon Moores) | terre rare/litio | supply chain batterie, dipendenza Cina |
| @Osinttechnical | difesa OSINT | tracking militare — anticipa escalation |
| @Aviation_Intel (Tyler Rogoway) | difesa/aerospazio | contratti Pentagono, droni |
| @JavierBlas | energia | scorte petrolio, OPEC+ |
| @anasalhajji | energia macro | Medio Oriente, Hormuz |

## Pipeline consigliata dal report

Trigger → NER (ticker/entità) → dedup embedding → classificazione impatto (LLM) → segnale con confidenza.
Priorità di spesa: Sorsa API (o Apify) per X, Apify Playwright per Truth Social, tutto il resto via RSS/EDGAR gratuiti.
