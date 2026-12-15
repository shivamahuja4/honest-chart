# Plan

The strategy and build plan live in the Claude Doc "Honest Chart: ad-funded growth strategy and MVP build plan"
(https://claude.ai/artifact/KEVMxU2tE3iZV1V9Nuq6w2). This file tracks the build order.

## MVP, weeks 1 to 6

| Week | Work | Status |
|---|---|---|
| 1 | Repo, CLAUDE.md, licence, CI; Western engine (tropical, Placidus and Whole Sign, True Node, Chiron, Lilith, unknown birth time, daylight saving); NASA DE421 cross-check | Done (PR #1) |
| 1 | Astro.com comparison for 20+ reference births, including house cusps | Open: Astro.com needs a signed-in account to show houses and Astro-Seek refuses automated browsers. Deferred by Shivam on 15 Dec 2026; revisit before launch |
| 2 | Site shell: Next.js, design tokens, light and dark themes, reserved ad slots, trust pages, "How we calculate", analytics, Search Console, Bing, sitemap index | Done (PR #2) |
| 3 | Birth chart, Big Three, unknown-time flow, share cards, city search; first deploy on Vercel (vercel.app, not indexed) | Done (PR #3) |
| 4 | Horoscope pipeline: transit facts per sign, snippet library, 7-day generation, review page, 48 sign pages, today's sky, daily rebuild | In progress: daily sky facts, today's sky page, daily rebuild, 24 daily sign pages (today and tomorrow) and the fact checker in review; weekly drafting run, weekly and monthly pages next |
| 5 | Email: sign-up, double opt-in, daily per-sign and Sunday letters; installable web app | Not started |
| 6 | Evergreen page sets, smoke test, uptime check, launch | Not started |

Phase 2 and the ad-network gates are in the strategy doc.

## Hosting (since week 3)

Two Vercel projects from this repo, both on the free tier: `honest-chart-engine` (root `engine/`, FastAPI as a
Python function) and `honest-chart` (root `web/`, Next.js). The site proxies `/api/engine/*` to the engine
(`ENGINE_URL`), so the browser only talks to one origin. Production deploys from `main`.

Domain launch checklist: register the domain, add it to the `honest-chart` project, set `NEXT_PUBLIC_SITE_URL`
and `NEXT_PUBLIC_ALLOW_INDEXING=true`, verify Search Console and Bing, submit `/sitemap.xml`.

Horoscope texts (decided by Shivam, 15 Dec 2026): the snippet library and generated horoscopes live in the
private repo `shivamahuja4/honest-chart-content`, never here. A weekly scheduled run drafts the coming week as a
PR there; Shivam reviews and merges. The site reads that repo with a read-only token (`CONTENT_GITHUB_TOKEN`,
Contents: read on that repo only) and shows a text only when its day file says `"status": "approved"`. Until then
each sign page shows the day's real sky facts with a note that the reading is being edited. Every draft must pass
`python engine/horoscope_check.py <file>`, which rejects any aspect, ingress, station, phase, house or time the
engine did not find for that day and sign.

Daily rebuild: `/today` and the sign pages are cached under the `daily` tag. Vercel Cron calls
`/api/cron/daily` at 05:10 UTC (just after midnight ET) with `CRON_SECRET`; there is no time-based revalidation.

Open before launch: rate-limit the chart API (Vercel Firewall rule or in-app), Astro.com cusp check, legal
review of Privacy and Terms.
