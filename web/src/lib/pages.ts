import { SIGNS } from "./chart";

// Registry of every static page: drives the sitemap and keeps real modified dates.
// Update `updated` when a page's content changes. Every new page set gets its own child sitemap.
// `updated` is empty for pages rebuilt daily: their sitemap entry carries no lastmod rather than a stale one.
export type StaticPage = { path: string; title: string; updated: string };

export const STATIC_PAGES: StaticPage[] = [
  { path: "/", title: "Home", updated: "2026-12-15" },
  { path: "/today", title: "Today's sky", updated: "2026-12-15" },
  { path: "/birth-chart", title: "Birth chart", updated: "2026-12-15" },
  { path: "/how-we-calculate", title: "How we calculate", updated: "2026-12-15" },
  { path: "/about", title: "About", updated: "2026-12-15" },
  { path: "/contact", title: "Contact", updated: "2026-12-15" },
  { path: "/privacy", title: "Privacy", updated: "2026-12-16" },
  { path: "/terms", title: "Terms", updated: "2026-12-15" },
];

// Daily horoscopes: an index plus today and tomorrow for each of the 12 signs (25 URLs, fixed).
export const HOROSCOPE_PAGES: StaticPage[] = [
  { path: "/horoscope", title: "Daily horoscopes", updated: "2026-12-15" },
  ...SIGNS.flatMap((s) => [
    { path: `/horoscope/${s.toLowerCase()}`, title: `${s} horoscope today`, updated: "" },
    { path: `/horoscope/${s.toLowerCase()}/tomorrow`, title: `${s} horoscope tomorrow`, updated: "" },
  ]),
];

// Child sitemaps listed in the sitemap index. Add one entry per page set. The evergreen sets (signs, compatibility,
// placements, the 2027 yearly horoscopes and sky events) list only approved pages: see EVERGREEN_SITEMAPS in
// src/lib/evergreen.ts.
export const SITEMAPS = [
  { path: "/sitemaps/pages.xml", pages: STATIC_PAGES },
  { path: "/sitemaps/horoscopes.xml", pages: HOROSCOPE_PAGES },
];
