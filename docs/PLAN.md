# Plan

The strategy and build plan live in the Claude Doc "Honest Chart: ad-funded growth strategy and MVP build plan"
(https://claude.ai/artifact/KEVMxU2tE3iZV1V9Nuq6w2). This file tracks the build order.

## MVP, weeks 1 to 6

| Week | Work | Status |
|---|---|---|
| 1 | Repo, CLAUDE.md, licence, CI; Western engine (tropical, Placidus and Whole Sign, True Node, Chiron, Lilith, unknown birth time, daylight saving); NASA DE421 cross-check | Done (PR #1) |
| 1 | Astro.com comparison for 20+ reference births, including house cusps | Open: Astro.com needs a signed-in account to show houses and Astro-Seek refuses automated browsers. Deferred by Shivam on 15 Dec 2026; revisit before launch |
| 2 | Site shell: Next.js, design tokens, light and dark themes, reserved ad slots, trust pages, "How we calculate", analytics, Search Console, Bing, sitemap index | In review |
| 3 | Birth chart, Big Three, unknown-time flow, share cards, city search; first deploy on Vercel (vercel.app, not indexed) | In review |
| 4 | Horoscope pipeline: transit facts per sign, snippet library, 7-day generation, review page, 48 sign pages, today's sky, daily rebuild | Not started |
| 5 | Email: sign-up, double opt-in, daily per-sign and Sunday letters; installable web app | Not started |
| 6 | Evergreen page sets, smoke test, uptime check, launch | Not started |

Phase 2 and the ad-network gates are in the strategy doc.

## Hosting (since week 3)

Two Vercel projects from this repo, both on the free tier: `honest-chart-engine` (root `engine/`, FastAPI as a
Python function) and `honest-chart` (root `web/`, Next.js). The site proxies `/api/engine/*` to the engine
(`ENGINE_URL`), so the browser only talks to one origin. Production deploys from `main`.

Domain launch checklist: register the domain, add it to the `honest-chart` project, set `NEXT_PUBLIC_SITE_URL`
and `NEXT_PUBLIC_ALLOW_INDEXING=true`, verify Search Console and Bing, submit `/sitemap.xml`.

Open before launch: rate-limit the chart API (Vercel Firewall rule or in-app), Astro.com cusp check, legal
review of Privacy and Terms.
