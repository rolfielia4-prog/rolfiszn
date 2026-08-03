# Ricerca 2 — Testate e aggregatori di news finanziarie con RSS (Gemini Deep Research, 2026-08)

> Report dell'utente. Valutazione per velocità breaking news, machine-readability, gratuito/paywall.
> ⚠️ Alcuni URL citati sono da verificare (es. feeds.reuters.com risulta storicamente dismesso) —
> vedi `ricerca-verifica-claude.md` per l'incrocio.

## Tier 1 istituzionali

| Testata | Feed RSS citati | Accesso | Velocità | Voto AI |
|---|---|---|---|---|
| Reuters | `http://feeds.reuters.com/reuters/businessNews`, `.../reuters/topNews`, `.../news/wealth` ⚠️ da verificare | feed gratuito, XML pulito | eccellente (wire service) | 9.5/10 |
| Bloomberg | `https://feeds.bloomberg.com/markets/news.rss` | anti-bot Cloudflare aggressivo, frequenti 403 | altissima ma inaffidabile per bot | 7.5/10 |
| WSJ | `https://feeds.a.dj.com/rss/RSSMarketsMain.xml`, `http://www.wsj.com/xml/rss/3_7031.xml` (business), `3_7014.xml` (tech) | paywall: solo titolo+snippet nell'XML | alta (scoop corporate USA) | 8/10 — trade sul solo titolo |
| Financial Times | `https://www.ft.com/?format=rss`, `https://www.ft.com/markets?format=rss` | paywall rigido, solo titoli | media-alta, forte su EMEA | 7.5/10 |
| Barron's | `https://feeds.barrons.com/rss/RSSMarketsMain.xml` | paywall | bassa (approfondimento) | 6.5/10 |

## Digital-first (aperti ai bot)

| Testata | Feed RSS | Accesso | Velocità | Voto AI |
|---|---|---|---|---|
| CNBC | Top: `https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664`; General: `https://www.cnbc.com/id/100003114/device/rss/rss.html` | gratuito, bot-tollerante, feed segmentati (tech/econ/earnings) | alta, eccellente su earnings e macro | 9.5/10 |
| MarketWatch | `http://feeds.marketwatch.com/marketwatch/topstories/`, `https://feeds.content.dowjones.io/public/rss/mw_topstories` | gratuito uso personale | eccellente ("Market Pulse") | 9/10 |
| Yahoo Finance | `https://finance.yahoo.com/rss/topstories` | gratuito, super-aggregatore (PR Newswire, Business Wire, GlobeNewswire) | media-alta, molto rumore | 8.5/10 — servono filtri NER per ticker |

## Crowdsourced / quantitativi

| Piattaforma | Feed RSS | Note | Voto AI |
|---|---|---|---|
| Seeking Alpha | `https://seekingalpha.com/feed.xml` + feed per ticker/sezione (earnings transcripts, IPO) | freemium, LENTO (revisione editoriale) — per trend medio termine | 8/10 |
| Investing.com | `https://www.investing.com/rss/news.rss` | gratuito, molto veloce su calendario economico globale/PMI/forex | 9/10 |
| Benzinga | `https://feeds.benzinga.com/benzinga` | gratuito; altissima velocità su upgrade/downgrade analisti, target price, M&A | 9.5/10 |
| Finviz | NESSUN RSS (solo scraping HTML) | sconsigliato come feed | 6/10 |
| TradingView News | nessun RSS pulito | contenuto social/grafico | 6.5/10 |

## Nicchia B2B (no RSS)

- **Axios Pro**, **The Information**: scoop eccellenti (Silicon Valley, M&A) ma consegna solo via email/paywall SaaS costoso → integrabili solo con un "email ingestion engine", fuori scope per l'MVP.

## Indicazioni architetturali

1. Le fonti governative (Fed/SEC/BLS) battono la stampa di 5-45 secondi → priorità (vedi ricerca 1)
2. Feed digital-first (CNBC, MarketWatch, Benzinga, Investing.com) = spina dorsale gratuita del monitoraggio continuo
3. Paywall (WSJ/FT/Bloomberg): usare solo il titolo dell'XML come trigger, non tentare scraping
4. Dedup semantico obbligatorio (embedding) per non generare segnali multipli sullo stesso evento
