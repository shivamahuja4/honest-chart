import { BIRTHDAYS } from "./birthdays";
import { SIGNS } from "./chart";
import { CALCULATORS, MOON_MONTHS, RETRO_PLANETS } from "./toolsData";

// Registry of every static page: drives the sitemap and keeps real modified dates.
// Update `updated` when a page's content changes. Every new page set gets its own child sitemap.
// `updated` is empty for pages rebuilt daily: their sitemap entry carries no lastmod rather than a stale one.
// /my-chart is left out on purpose: it is a personal page (noindex), so it belongs in no sitemap.
export type StaticPage = { path: string; title: string; updated: string };

export const STATIC_PAGES: StaticPage[] = [
  { path: "/", title: "Home", updated: "2026-12-31" },
  { path: "/today", title: "Today's sky", updated: "2026-12-15" },
  { path: "/birth-chart", title: "Birth chart", updated: "2026-12-15" },
  { path: "/birth-sky", title: "3D birth sky", updated: "2026-12-31" },
  { path: "/how-we-calculate", title: "How we calculate", updated: "2026-12-31" },
  { path: "/about", title: "About", updated: "2026-12-15" },
  { path: "/contact", title: "Contact", updated: "2026-12-15" },
  { path: "/privacy", title: "Privacy", updated: "2026-12-24" },
  { path: "/terms", title: "Terms", updated: "2026-12-15" },
];

// Horoscopes: an index plus today, tomorrow, this week, this month and love for each of the 12 signs (61 URLs, fixed).
export const HOROSCOPE_PAGES: StaticPage[] = [
  { path: "/horoscope", title: "Horoscopes", updated: "2026-12-21" },
  ...SIGNS.flatMap((s) => [
    { path: `/horoscope/${s.toLowerCase()}`, title: `${s} horoscope today`, updated: "" },
    { path: `/horoscope/${s.toLowerCase()}/tomorrow`, title: `${s} horoscope tomorrow`, updated: "" },
    { path: `/horoscope/${s.toLowerCase()}/weekly`, title: `${s} weekly horoscope`, updated: "" },
    { path: `/horoscope/${s.toLowerCase()}/monthly`, title: `${s} monthly horoscope`, updated: "" },
    { path: `/horoscope/${s.toLowerCase()}/love`, title: `${s} love horoscope`, updated: "" },
  ]),
];

// Tools: Moon phase and calendar, retrograde status, calculators, sign dates, synastry, personal transits,
// composite chart, Moon widget (all fixed: 1 + 1 + 1 + 36 + 1 + 8 + 1 + 16 + 1 + 1 + 1 + 1 = 69 URLs). Pages rebuilt daily carry no lastmod.
// /chinese-zodiac is the hub of the Chinese zodiac texts, so its entry is in /sitemaps/chinese-zodiac.xml only.
const TOOLS_UPDATED = "2026-12-21";
export const TOOL_PAGES: StaticPage[] = [
  { path: "/moon", title: "Moon phase today", updated: "" },
  { path: "/moon/calendar", title: "Moon calendar 2026 to 2028", updated: TOOLS_UPDATED },
  { path: "/moon/widget", title: "Moon phase widget", updated: TOOLS_UPDATED },
  ...MOON_MONTHS.map((m) => ({ path: `/moon/${m.slug}`, title: `Moon calendar ${m.slug}`, updated: TOOLS_UPDATED })),
  { path: "/retrograde", title: "Retrograde planets now", updated: "" },
  ...RETRO_PLANETS.map((p) => ({ path: `/retrograde/${p.toLowerCase()}`, title: `Is ${p} retrograde?`, updated: "" })),
  { path: "/calculators", title: "Calculators", updated: TOOLS_UPDATED },
  ...CALCULATORS.map((c) => ({ path: `/calculators/${c.slug}`, title: c.name, updated: TOOLS_UPDATED })),
  { path: "/zodiac-sign-dates", title: "Zodiac sign dates", updated: TOOLS_UPDATED },
  { path: "/synastry", title: "Synastry chart", updated: TOOLS_UPDATED },
  { path: "/composite", title: "Composite chart", updated: TOOLS_UPDATED },
  { path: "/transits", title: "Your transits today", updated: TOOLS_UPDATED },
];

// Birthdays: a hub plus one page per calendar day, Feb 29 included (1 + 366 = 367 URLs, fixed).
export const BIRTHDAY_PAGES: StaticPage[] = [
  { path: "/birthday", title: "Zodiac sign by birthday", updated: TOOLS_UPDATED },
  ...BIRTHDAYS.map((b) => ({ path: `/birthday/${b.slug}`, title: `${b.label} zodiac sign`, updated: TOOLS_UPDATED })),
];

// The 366 day pages stay live for visitors but are kept out of Google's index for now (noindex, follow; left out of
// the sitemap and IndexNow). Google dropped many of our pages as "crawled, currently not indexed" a week after launch,
// most likely because a new domain published ~690 mostly templated URLs at once (Shivam's call, 24 Dec 2026). Set to
// true once the day pages carry enough unique text to stand on their own.
export const BIRTHDAY_DAYS_INDEXED = false;
export const BIRTHDAY_INDEXED_PAGES: StaticPage[] = BIRTHDAY_DAYS_INDEXED ? BIRTHDAY_PAGES : BIRTHDAY_PAGES.slice(0, 1);

// Child sitemaps listed in the sitemap index. Add one entry per page set. The evergreen sets (signs, compatibility,
// placements, the 2027 yearly horoscopes and sky events) list only approved pages: see EVERGREEN_SITEMAPS in
// src/lib/evergreen.ts.
export const SITEMAPS = [
  { path: "/sitemaps/pages.xml", pages: STATIC_PAGES },
  { path: "/sitemaps/horoscopes.xml", pages: HOROSCOPE_PAGES },
  { path: "/sitemaps/tools.xml", pages: TOOL_PAGES },
  { path: "/sitemaps/birthdays.xml", pages: BIRTHDAY_INDEXED_PAGES },
];
