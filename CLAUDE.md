# Stars Explained: instructions for Claude

Stars Explained is a free, ad-funded **Western (tropical)** astrology website. Positioning: "the honest, accurate
birth chart, explained like a friend". Owner: Shivam (GitHub `shivamahuja4`). It is a separate brand and
codebase from AstroShaswaat (the Vedic site); never share a database, project or credentials between them.

Read first: `docs/PLAN.md` (build order; the strategy doc is linked there) and `docs/CALCULATIONS.md`
(every calculation convention and its evidence).

## Rules that do not bend

- **Tropical zodiac.** Defaults: Placidus houses (Whole Sign, Koch, Equal, Porphyry as options), Porphyry
  fallback at polar latitudes, True Node, mean Lilith, Chiron, day/night Part of Fortune, orbs 8° with the
  Sun or Moon and 6° otherwise. Any change updates `docs/CALCULATIONS.md` in the same PR.
- **No silent fallbacks.** If the Swiss Ephemeris files are missing, fail loudly (`EphemerisMissing`, `/ready` 503).
- **Test against independent references, never against our own output.** Keep the DE421 cross-check green.
- **Birth data stays out of URLs and logs.** Chart requests are POST bodies; share links use the URL fragment.
- **AGPL.** All code here is public under AGPL-3.0. Interpretation texts and horoscope content are NOT stored in
  this repo; they live in the database or a separate private store.
- **Cost guards.** Every crawlable URL pattern is finite and counted before it ships (years 2026 to 2028 only,
  no city × date pages). Pre-build page sets; only the daily pages rebuild, once a day, on demand. No
  time-based ISR. Rate-limit the chart API.
- **Never invent numbers.** Dates, times and positions on pages come from the engine; traffic figures from
  Search Console or analytics.
- **Content voice:** warm, specific, second person, inclusive (partners, they/them), astrology as a lens for
  reflection. No fear, no fate, no health, legal, money or pregnancy predictions. Label AI-assisted text.
- **Texts:** Claude writes, reviews, approves and merges texts in the private content repo (Shivam's decision,
  15 Dec 2026). Every horoscope passes `engine/horoscope_check.py`; labels never claim a person edited the text.

## Workflow

- Never commit to `main`. Branch (`feat/`, `fix/`, `docs/`, `chore/`), push, open a PR. Shivam merges code PRs here.
- Commit as `shivamahuja4 <shivamahuja4@gmail.com>` (Vercel blocks deploys from commits it cannot match).
- Keep each PR focused, say what changed and how it was checked. CI must pass.
- No new paid service, API or credential without Shivam's approval.

## Website (`web/`)

- Next.js 16 App Router, TypeScript, Tailwind 4, Cache Components on. Read `web/AGENTS.md`: this Next.js
  version differs from older ones; check `web/node_modules/next/dist/docs/` before using an API.
- Colours only through the tokens in `web/src/app/globals.css`; both themes must pass contrast 4.5:1.
- Every public page: `pageMeta()` from `src/lib/meta.ts`, an entry in `src/lib/pages.ts` (drives the sitemap
  index and modified dates), works at 375 px, text 12 px or larger.
- Navigation is one list, `src/lib/nav.ts`: it drives the desktop dropdowns, the phone menu and strip, and the
  footer. Every PR that adds a feature or page set adds its hub there, in the section a visitor would look in.
- Ads only through `<AdSlot>` and the rules in `docs/ADS.md`.
- `cd web && npm run lint && npm run build` before pushing; keep Lighthouse mobile at 90+.

## Engine

```bash
cd engine && pip install -r requirements-dev.txt && python -m pytest -q
cd engine && uvicorn main:app --reload --port 8000
```

- `chart.py`: natal chart, houses, aspects, Big Three. `birth_time.py`: local time to UT, DST gaps and repeats.
- `cities.py` + `cities15000.txt`: GeoNames city search (CC BY 4.0, attribution required on the site).
- `ephe/`: Swiss Ephemeris data files, 1800 to 2400. Dates outside that range are refused.
- Python 3.12 in CI and Docker.
