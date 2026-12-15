# Evergreen pages

Five fixed page sets, built from the engine almanac (`GET /api/almanac`, 2026 to 2028) and texts in the
private content repo (`evergreen/<set>.json`). Code: `web/src/lib/evergreen.ts`, `web/src/components/Evergreen.tsx`.

| Set | URL | Pages | Computed block |
|---|---|---|---|
| signs | `/signs/<sign>` | 12 | Sun's dates in the sign, 2026 to 2028 |
| compatibility | `/compatibility/<a>-and-<b>` | 78 | elements, modalities, rulers, angle between signs |
| placements | `/placements/<body>-in-<sign>` | 156 (13 bodies) | the body's periods in the sign (Sun, Mercury to Pluto) |
| yearly-2027 | `/horoscope/<sign>/2027` | 12 | 2027 eclipses, Mercury retrogrades, slow-planet ingresses, New/Full Moon in the sign, in solar houses |
| events | `/events/<slug>` | 61 | full Moons (blue moon for a month's second), Mercury retrogrades, eclipses: times, degrees, house per sign |

Plus four hubs (`/signs`, `/compatibility`, `/placements`, `/events`): 323 URLs in all, fixed in code.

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

## Notes

- `/events/*` lists its slugs from the almanac at build time. If the engine can't serve it then (the engine and
  site deploy together, and Vercel Hobby builds one at a time), the build logs it and the event pages render on
  their first visit instead. Nothing is published either way until its text is approved.
- With Cache Components, an unknown slug (for example `/signs/nope`) streams the not-found page with status 200
  and `noindex`, as Next.js documents; known but unapproved slugs return a real 404.
