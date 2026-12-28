# Evergreen pages

Five fixed page sets, built from the engine almanac (`GET /api/almanac`, 2026 to 2028) and texts in the
private content repo (`evergreen/<set>.json`). Code: `web/src/lib/evergreen.ts`, `web/src/components/Evergreen.tsx`.

| Set | URL | Pages | Computed block |
|---|---|---|---|
| signs | `/signs/<sign>` | 12 | Sun's dates in the sign, 2026 to 2028 |
| compatibility | `/compatibility/<a>-and-<b>` | 78 | elements, modalities, rulers, angle between signs |
| placements | `/placements/<body>-in-<sign>` | 156 (13 bodies) | the body's periods in the sign (Sun, Mercury to Pluto) |
| yearly-2027 | `/horoscope/<sign>/2027` | 12 | key dates box (eclipses, Mercury and Mars retrograde, slow-planet ingresses, New/Full Moon in the sign) and every event month by month, in solar houses (`web/src/lib/yearly.ts`) |
| events | `/events/<slug>` | 61 | full Moons (blue moon for a month's second), Mercury retrogrades, eclipses: times, degrees, house per sign |
| life-path | `/life-path-number/<n>` (1 to 9, 11, 22, 33) | 12 | none (numerology); hub `/life-path-number` |
| chinese-zodiac | `/chinese-zodiac/<animal>` | 12 | the animal's years and elements, 1924 to 2043, from the engine |

Plus four hubs (`/signs`, `/compatibility`, `/placements`, `/events`): 323 URLs in all, fixed in code.

## Blog

`/blog`, `/blog/<slug>` and `/blog/feed.xml` (RSS, 30 newest), from `blog/<slug>.json` in the content repo, published
by its build as `blog.json`. Code: `web/src/lib/blog.ts`, `web/src/app/blog/`. Same publishing rule as the sets
above: only approved posts exist, and the content build refuses an approved post that breaks the blog check.
Cost guard: one URL per approved post, capped at 1,000 (`BLOG_MAX`); slugs are 2 to 12 lowercase words. Posts
never carry dates, times or degrees in their text: `events` names `/events/<slug>` pages and the post shows their
times from the almanac. Child sitemap `/sitemaps/blog.xml`; new and updated posts go to IndexNow with the daily
cron. Texts here and in every set may link to other pages on the site as `[label](/path)`; outside links stay
plain text.

## Publishing rule

A page is live only when its entry in `evergreen/<set>.json` on the content repo's `main` has
`"status": "approved"`, a title, description, body and `updated` date. Anything else answers 404, is never linked
from another page and is left out of the sitemaps. A hub is a 404 until one of its pages is approved; a set's
child sitemap joins the sitemap index only then. The daily cron marks the evergreen cache stale, so an approved
text appears within a day without a redeploy.

Entry format (body: blank lines between paragraphs, `## ` for subheadings, `- ` for list items; no HTML):

```json
{ "aries": { "status": "approved", "title": "...", "description": "...", "body": "...", "updated": "2026-12-15" } }
```

`yearly-2027` entries also carry `hook` (one line for the home page) and `months` (`january` to `december`), shown
beside that month's exact dates. Check them with `python engine/yearly_check.py <file>`: it rejects an event in the
wrong month, a planet in a sign it isn't in, or a sign in the wrong solar house. The home page features the 12 pages
while yearly searches peak (December and January); move that block down once they fade.

## Notes

- `/events/*` lists its slugs from the almanac at build time. If the engine can't serve it then (the engine and
  site deploy together, and Vercel Hobby builds one at a time), the build logs it and the event pages render on
  their first visit instead. Nothing is published either way until its text is approved.
- With Cache Components, an unknown slug (for example `/signs/nope`) streams the not-found page with status 200
  and `noindex`, as Next.js documents; known but unapproved slugs return a real 404.

## Tool pages (no texts needed)

Built only from engine data, so they are live without a content text. 66 URLs, all fixed in code
(`web/src/lib/toolsData.ts`, `TOOL_PAGES` in `web/src/lib/pages.ts`, child sitemap `/sitemaps/tools.xml`):

| Pages | URL | Count | Rebuilt |
|---|---|---|---|
| Moon phase today | `/moon` | 1 | daily |
| Moon calendar hub and months 2026 to 2028 | `/moon/calendar`, `/moon/<month>-<year>` | 37 | never (fixed) |
| Retrograde planets now, per planet | `/retrograde`, `/retrograde/<planet>` (Mercury to Pluto) | 9 | daily |
| Calculators hub and 16 calculators | `/calculators`, `/calculators/<tool>` | 17 | never |
| Zodiac sign dates | `/zodiac-sign-dates` | 1 | never |
| Chinese zodiac years, led by the coming or current New Year (listed in `/sitemaps/chinese-zodiac.xml`) | `/chinese-zodiac` | 1 | daily (current year) |
| Synastry chart (two people) | `/synastry` | 1 | never |
| Your transits today (personal, in the browser) | `/transits` | 1 | never |
| Composite chart (two people) | `/composite` | 1 | never |
| Free Moon widget page (the embed itself, `/embed/moon`, is noindex and not in the sitemap) | `/moon/widget` | 1 | never |
| Weekly, monthly and love horoscopes per sign | `/horoscope/<sign>/weekly`, `/monthly`, `/love` | 36 | daily (period facts + approved texts) |

Birthday pages: `/birthday` plus one page per calendar day, Feb 29 included (`/birthday/<month>-<day>`): 367 URLs,
fixed in `web/src/lib/birthdays.ts`, child sitemap `/sitemaps/birthdays.xml`, built once from the almanac.

Birth data for the calculators travels only in POST bodies through the rate-limited proxy (`web/src/proxy.ts`).
