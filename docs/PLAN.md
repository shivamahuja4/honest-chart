# Plan

The strategy and build plan live in the Claude Doc "Honest Chart: ad-funded growth strategy and MVP build plan"
(https://claude.ai/artifact/KEVMxU2tE3iZV1V9Nuq6w2). This file tracks the build order.

## MVP, weeks 1 to 6

| Week | Work | Status |
|---|---|---|
| 1 | Repo, CLAUDE.md, licence, CI; Western engine (tropical, Placidus and Whole Sign, True Node, Chiron, Lilith, unknown birth time, daylight saving); NASA DE421 cross-check | Done (PR #1) |
| 1 | Astro.com comparison for 20+ reference births, including house cusps | Done 15 Dec 2026: 20 births, every house cusp and UT time matches Astro.com (PR #5, `engine/tests/test_astrocom_cusps.py`) |
| 2 | Site shell: Next.js, design tokens, light and dark themes, reserved ad slots, trust pages, "How we calculate", analytics, Search Console, Bing, sitemap index | Done (PR #2) |
| 3 | Birth chart, Big Three, unknown-time flow, share cards, city search; first deploy on Vercel (vercel.app, not indexed) | Done (PR #3) |
| 4 | Horoscope pipeline: daily sky facts, today's sky, 24 daily sign pages (today and tomorrow), fact checker, weekly writing run, daily rebuild | Done (PR #10) |
| 5 | Installable web app | Done (PR #10). Email is on hold until the domain is live and there are visitors (Shivam, 15 Dec 2026) |
| 6 | Almanac 2026 to 2028, 323 evergreen URLs (`docs/EVERGREEN.md`), hourly smoke test | Done (PR #10) |

Phase 2 and the ad-network gates are in the strategy doc.

## Growth phase: traffic plan to $500 a month

Plan: Claude Doc "Plan traffic to reach $500/month from ads" (https://claude.ai/artifact/KCJdH5wcgcWh7Qw56igpJo).
Target $500/month from ads by June 2027 (a stretch; likely $100 to $250 in June and $500 by September or
October). Ad gates: AdSense once about 40 pages are live (late January 2027), Journey by Mediavine at 5,000
sessions a month with a 4-month-old domain (about April), Raptive at 25,000 page views (about June). Channels:
Google, Bing with IndexNow, AI answer engines, Pinterest.

Page order (each text written, reviewed and approved by Claude, about 40 pages a week):

| Due | Set | Pages | Approved on 16 Dec 2026 |
|---|---|---|---|
| 5 Jan 2027 | yearly-2027 | 12 | 12, done |
| 15 Jan | events in 2027 | about 20 | 18 |
| 20 Jan | signs and hubs | 12 | 12, done |
| Jan to Feb | compatibility | 78 | 78, done |
| Feb to Mar | placements | 156 | 0, next |
| Mar onward | new sets: planet in house (120), rising (12), monthly 2027 (144), Moon calendar (12) | 288 | 0 |

120 evergreen texts are approved, past the about 40 the AdSense application needs, so it can go in once the
domain is live. Daily horoscopes start with the first weekly run (16 Dec 2026, writing 21 to 27 Dec); until then
the sign pages show the day's sky facts.

Build order:

| Month | Build | Status |
|---|---|---|
| Dec | IndexNow ping in the daily cron; robots.txt naming AI crawlers; domain switch-over and indexing on (needs Shivam's domain) | IndexNow and robots done (PR #12); domain waits on Shivam |
| Jan | Remember-my-sign home; links from chart results to placement pages; Pinterest pin images (1000x1500, from engine data and approved texts); ad slots wired but off | Remember-my-sign done (PR #12); pin images and feeds built (24 Dec 2026) |
| Feb | Email (if Shivam lifts the hold); "compare with a partner" share link (data in the URL fragment) | Not started |
| Mar | Planet-in-house, rising and monthly 2027 sets | Not started |
| Apr | "Remind me" for events; speed pass (Lighthouse mobile 90+) | Not started |
| May to Jun | Journey, then Raptive applications | Not started |

Shivam's part: register the domain; Search Console, Bing and analytics on domain day; a Pinterest business account; the AdSense application; merging code PRs here.

## Growth engine (since 21 Dec 2026)

Shivam's goal (21 Dec 2026): an automated machine that writes and updates content, gets it reviewed and merged
without waiting on a person, gets it indexed fast, and learns from the numbers every week. Full write-up: Claude Doc
"Stars Explained growth engine" (https://claude.ai/artifact/M1u2W2TVsdYsC9M6bBb17o).

| Loop | What runs | Where | Merges itself? |
|---|---|---|---|
| Daily horoscopes | Weekly run (Wed) writes next Mon to Sun, review pass, fact checker | content repo | Yes |
| Blog | Twice-weekly run (Mon, Thu): 2 new posts from `growth/TOPICS.md` + 1 refresh of an older page; separate review pass; `node build.mjs --check` | content repo | Yes |
| Indexing | Daily cron: rebuild, then IndexNow (Bing, Yandex, Seznam, Naver) for changed URLs; sitemaps with real `lastmod` for Google | site | n/a |
| Learning | Weekly growth review (Mon): Search Console, Bing and analytics numbers into `growth/LOG.md`, re-ranks topics, picks pages to refresh, opens code PRs for site fixes | content repo (log), this repo (PRs) | Log yes; code PRs wait for Shivam |

Google has no "ping" any more (retired 2023) and its Indexing API is only for job and livestream pages, so
Google is fed by sitemaps with true modified dates, internal links and Search Console. Code PRs here still need
Shivam's merge (CLAUDE.md); only texts merge themselves.

Demand check (added 28 Dec 2026): topics are ranked from our own queries when there are any and, while the site has
too few, from Bing's US impressions for a phrase across all sites (`GetKeywordStats` in the Bing Webmaster API, free, key already
set). First result: in the latest four weekly figures (to 26 Dec), "chinese new year 2027" had 19,142 Bing US impressions, against 485
for "mercury retrograde 2027" and 261 for "horoscope 2027". So the Year of the Goat leads the blog and refresh list
until the New Year on 6 Feb 2027. Existing pages are deepened for it; the pause on new page sets stands.

Baseline, 21 Dec 2026 (Search Console, about 5 days of data): 14 clicks, 1.25K impressions, average position
45.1, 128 pages indexed. Weekly numbers go in `growth/LOG.md` in the content repo.

## Competitor gap build (since 21 Dec 2026)

Research: Claude Doc "Competitor features and traffic gaps" (https://claude.ai/artifact/VYTSe23za6QvjwWSGySJNH),
from Serpstat top pages of 8 competitors and DataForSEO US search volumes. Shivam decided (21 Dec 2026) to add
numerology (life path) and the Chinese zodiac, and not angel numbers or tarot.

| Step | Work | Status |
|---|---|---|
| 1 | Moon phase today and Moon calendar; live retrograde pages; 14 calculators; zodiac sign dates; Chinese zodiac years | Done (PR 18) |
| 2 | Synastry chart, birthday pages (366 days), personal daily transits, shareable result cards and link previews (Shivam chose these, 21 Dec 2026) | Done (PR 21) |
| 2b | Composite chart; solar return; Moon phase you were born under; weekly, monthly and love horoscope pages; life path and Chinese animal pages; embeddable Moon widget (`/embed/moon`, for links) | Done (PR 22) |
| 2c | My chart (`/my-chart`): saved chart on the device, today's transits and the next 30 days, no login (Shivam's choice, 24 Dec 2026). Personal page: `noindex`, in no sitemap | This PR |
| 3 | Texts: weekly + love (every Wednesday run), monthly (month end), life path 12 and Chinese animals 12 (done, content PR 18), placements in batches of 12 a few days apart (Moon done; Sun, Venus, Mars, Mercury next) | Content runs |

## Hosting (since week 3)

Two Vercel projects from this repo, both on the free tier: `honest-chart-engine` (root `engine/`, FastAPI as a
Python function) and `honest-chart` (root `web/`, Next.js). The site proxies `/api/engine/*` to the engine
(`ENGINE_URL`), so the browser only talks to one origin. Production deploys from `main`.

Brand and domain (decided 16 Dec 2026): **Stars Explained** at `starsexplained.com`. The repos and Vercel projects keep
their `honest-chart` names; only the public brand changed.

Domain launch checklist: register the domain, add it to the `honest-chart` project, set `NEXT_PUBLIC_SITE_URL`
and `NEXT_PUBLIC_ALLOW_INDEXING=true`, verify Search Console and Bing, submit `/sitemap.xml`. Set `ENGINE_KEY`
(below) first if it isn't already.

Horoscope texts (decided by Shivam, 15 Dec 2026): the snippet library and generated horoscopes live in the
private repo `shivamahuja4/honest-chart-content`, never here. Claude writes, reviews, approves and merges
all texts there (Shivam's decision, 15 Dec 2026); Shivam can still edit or revert anything. A weekly scheduled run
(Wednesdays) writes the coming Monday to Sunday, does a separate review pass, runs the fact checker, marks the days
approved and merges its PR; a day that fails stays a draft. A third Vercel project, `honest-chart-content`, builds that repo on every push and serves only approved
texts as static JSON with `noindex` (its `build.mjs` drops drafts); the site reads it from `CONTENT_URL`
(default `https://honest-chart-content.vercel.app`), with no token, and shows a text only when its day file says `"status": "approved"`. Until then
each sign page shows the day's real sky facts with a note that the reading is being edited. Every draft must pass
`python engine/horoscope_check.py <file>`, which rejects any aspect, ingress, station, phase, house or time the
engine did not find for that day and sign.

Daily rebuild: `/today` and the sign pages are cached under the `daily` tag. Vercel Cron calls
`/api/cron/daily` at 05:10 UTC (just after midnight ET) with `CRON_SECRET`; there is no time-based revalidation.

Labels on AI-assisted text say it was written with AI help and checked against our own calculations; they never
claim that a person edited it.

Chart API rate limit (since 16 Dec 2026): `web/src/proxy.ts` allows each visitor 20 chart requests a minute and
300 a day (counted in the server's memory, per IP, nothing else stored) and answers 429 past that. It forwards the
request to the engine with a shared secret, `ENGINE_KEY`, and the engine refuses `/api/chart` and `/api/big-three`
without it, so the limit can't be skipped by calling the engine directly. **Shivam: set the same random
`ENGINE_KEY` on both Vercel projects (`honest-chart` and `honest-chart-engine`, Production) and redeploy both.**
Until then the engine stays open and the smoke test shows a warning. A Vercel Firewall rate-limit rule can be
added on top later if the plan includes it.

Uptime: the smoke test runs hourly and after every production deploy. GitHub runs scheduled workflows late or
skips them (1 of about 16 hourly runs happened on 15-16 Dec 2026), so a free external monitor on `/ready` and `/`
would be a better alarm; that needs Shivam's approval (new service).

Open before launch: legal review of Privacy and Terms (Shivam).

## Social media (since 24 Dec 2026)

Shivam lifted the hold on social media on 24 Dec 2026. Pinterest comes first, because it can publish by itself from our
own RSS feeds, for free and without an API key (https://help.pinterest.com/en-gb/node/1616).

- Feeds, one per board: `/pins/feeds/2027-horoscopes.xml`, `/pins/feeds/moon-and-retrogrades.xml`,
  `/pins/feeds/zodiac-and-birth-charts.xml`. Pictures: `/pins/<slug>.png`, 1000x1500, drawn by `src/lib/pinImage.tsx`.
- Words come from `pins/*.json` in the private content repo. Dates on a pin come from the engine almanac, never the text.
- A pin joins its feed on its `publish` day (US Eastern), after the daily cron. Feeds and pictures are in no sitemap, and
  every pin links to a page that already exists, so this adds no crawlable page set.
- The feed must list each picture once: Pinterest makes a separate pin from every picture it finds in an item.
- No link posting on Reddit: astrology subreddits ban or tightly limit it.
