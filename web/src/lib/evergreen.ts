import { cacheLife, cacheTag } from "next/cache";

import { SIGNS } from "./chart";
import { SKY_TZ, SKY_TZ_LABEL } from "./sky";

// Evergreen page sets (sign guides, compatibility, placements, the 2027 yearly horoscopes and dated sky events).
//
// Every URL pattern here is finite and fixed in code: 12 + 78 + 156 + 12 + 61 pages, events 2026 to 2028 only.
// The computed blocks come from the engine almanac (GET /api/almanac). The written texts come from the private
// content repo (evergreen/<set>.json); a page exists only once its text there has "status": "approved".
// Unapproved pages answer 404, are never linked and never appear in a sitemap: no thin pages.

export const EVERGREEN_TAG = "evergreen";
export type EvergreenSet = "signs" | "compatibility" | "placements" | "yearly-2027" | "events" | "life-path" | "chinese-zodiac";

// Numerology and Chinese zodiac texts: one per life path number and one per animal (12 + 12 fixed slugs).
export const LIFE_PATH_NUMBERS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "11", "22", "33"];
export const CHINESE_ANIMALS = ["Rat", "Ox", "Tiger", "Rabbit", "Dragon", "Snake", "Horse", "Goat", "Monkey", "Rooster", "Dog", "Pig"];
export const animalFromSlug = (slug: string) => CHINESE_ANIMALS.find((a) => a.toLowerCase() === slug) ?? null;
// `hook` (the home page line) and `months` (january to december) come only with the yearly horoscopes.
export type EvergreenText = { title: string; description: string; body: string; updated: string; hook?: string; months?: Record<string, string> };

const ENGINE_URL = (process.env.ENGINE_URL ?? "http://127.0.0.1:8000").replace(/\/$/, "");
// Approved texts only, published as static JSON by the Vercel project built from the private content repo
// (its build.mjs drops every draft). No token needed.
const CONTENT_URL = (process.env.CONTENT_URL ?? "https://honest-chart-content.vercel.app").replace(/\/$/, "");

// ---------- Slugs ----------

export type Sign = (typeof SIGNS)[number];
export const signSlug = (s: string) => s.toLowerCase();
export const signFromSlug = (slug: string): Sign | null => SIGNS.find((s) => s.toLowerCase() === slug) ?? null;

export const COMPATIBILITY_PAIRS: [Sign, Sign][] = SIGNS.flatMap((a, i) => SIGNS.slice(i).map((b) => [a, b] as [Sign, Sign]));
export const pairSlug = (a: string, b: string) => `${signSlug(a)}-and-${signSlug(b)}`;
export const pairFromSlug = (slug: string) => COMPATIBILITY_PAIRS.find(([a, b]) => pairSlug(a, b) === slug) ?? null;

// Bodies with a placement page. The almanac covers the Sun and Mercury to Pluto; the Moon, Chiron, the North
// Node and Lilith pages carry the text and the sign facts only.
export const PLACEMENT_BODIES = ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto",
  "Chiron", "North Node", "Lilith"] as const;
export type PlacementBody = (typeof PLACEMENT_BODIES)[number];
const bodySlug = (b: string) => b.toLowerCase().replace(/ /g, "-");
export const placementSlug = (body: string, sign: string) => `${bodySlug(body)}-in-${signSlug(sign)}`;
export const PLACEMENTS: [PlacementBody, Sign][] = PLACEMENT_BODIES.flatMap((b) => SIGNS.map((s) => [b, s] as [PlacementBody, Sign]));
export const placementFromSlug = (slug: string) => PLACEMENTS.find(([b, s]) => placementSlug(b, s) === slug) ?? null;

// ---------- Almanac ----------

export type Period = { body: string; sign: string; start: string | null; end: string | null; retrograde_entry: boolean };
export type Retrograde = { body: string; station_retrograde: string | null; sign_at_retrograde: string | null; degree_at_retrograde: number | null;
  station_direct: string | null; sign_at_direct: string | null; degree_at_direct: number | null };
export type Lunation = { phase: "new moon" | "full moon"; utc: string; sign: string; degree: number };
export type Eclipse = { kind: "solar" | "lunar"; type: string; utc: string; sign: string; degree: number };
export type Almanac = { window: { start: string; end: string }; sign_periods: Record<string, Period[]>;
  retrogrades: Record<string, Retrograde[]>; lunations: Lunation[]; eclipses: Eclipse[] };

// The almanac never changes for a given engine version, so it is cached for good. Build-time callers
// (generateStaticParams) need it to succeed: a failure there stops the build rather than dropping pages.
export async function getAlmanac(): Promise<Almanac> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 31_536_000, expire: 31_536_000 }); // no timer
  const r = await fetch(`${ENGINE_URL}/api/almanac`);
  if (!r.ok) throw new Error(`Engine /api/almanac answered ${r.status}`);
  return r.json();
}

// ---------- Dated events ----------

export const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

export type SkyEvent =
  | { slug: string; kind: "full-moon"; title: string; utc: string; lunation: Lunation }
  | { slug: string; kind: "mercury-retrograde"; title: string; utc: string; retrograde: Retrograde }
  | { slug: string; kind: "eclipse"; title: string; utc: string; eclipse: Eclipse };

const monthYear = (utc: string) => {
  const [y, m] = localDateParts(utc);
  return { slug: `${MONTHS[m - 1]}-${y}`, label: `${cap(MONTHS[m - 1])} ${y}` };
};
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

// Full Moons (the second in a calendar month is a blue moon), Mercury retrogrades (named by the month the
// station falls in) and eclipses, 2026 to 2028, months counted in US Eastern time.
export function skyEvents(a: Almanac): SkyEvent[] {
  const events: SkyEvent[] = [];
  const fullMonths = new Set<string>();
  for (const l of a.lunations.filter((x) => x.phase === "full moon")) {
    const my = monthYear(l.utc);
    const blue = fullMonths.has(my.slug);
    fullMonths.add(my.slug);
    events.push({ slug: `${blue ? "blue-moon" : "full-moon"}-${my.slug}`, kind: "full-moon",
      title: `${blue ? "Blue moon" : "Full Moon"} in ${l.sign}, ${my.label}`, utc: l.utc, lunation: l });
  }
  for (const r of a.retrogrades.Mercury ?? []) {
    if (!r.station_retrograde) continue;
    const my = monthYear(r.station_retrograde);
    events.push({ slug: `mercury-retrograde-${my.slug}`, kind: "mercury-retrograde",
      title: `Mercury retrograde, ${my.label}`, utc: r.station_retrograde, retrograde: r });
  }
  for (const e of a.eclipses) {
    const my = monthYear(e.utc);
    events.push({ slug: `${e.kind}-eclipse-${my.slug}`, kind: "eclipse",
      title: `${cap(e.type)} ${e.kind} eclipse in ${e.sign}, ${my.label}`, utc: e.utc, eclipse: e });
  }
  events.sort((x, y) => x.utc.localeCompare(y.utc));
  if (new Set(events.map((e) => e.slug)).size !== events.length) throw new Error("Duplicate sky event slug");
  return events;
}

// ---------- Texts ----------

// Approved texts for one set, keyed by slug. Cached under the evergreen tag, which the daily cron marks stale,
// so a text approved in the content repo appears within a day without a redeploy.
export async function getTexts(set: EvergreenSet): Promise<Record<string, EvergreenText>> {
  "use cache";
  cacheTag(EVERGREEN_TAG);
  try {
    const r = await fetch(`${CONTENT_URL}/evergreen/${set}.json`);
    if (r.status === 404) {
      cacheLife({ stale: 300, revalidate: 31_536_000, expire: 31_536_000 });
      return {};
    }
    if (!r.ok) throw new Error(`Content site answered ${r.status} for evergreen/${set}.json`);
    const doc: Record<string, EvergreenText & { status?: string }> = await r.json();
    const approved = Object.fromEntries(
      Object.entries(doc)
        .filter(([, t]) => t.status === "approved" && t.title && t.description && t.body && /^\d{4}-\d{2}-\d{2}$/.test(t.updated ?? ""))
        .map(([slug, t]) => [slug, { title: t.title, description: t.description, body: t.body, updated: t.updated,
          ...(t.hook ? { hook: t.hook } : {}), ...(t.months ? { months: t.months } : {}) }]),
    );
    cacheLife({ stale: 300, revalidate: 31_536_000, expire: 31_536_000 }); // no timer: the daily cron rebuilds it
    return approved;
  } catch (e) {
    console.error("Evergreen texts unavailable", e);
    cacheLife({ stale: 30, revalidate: 60, expire: 300 });
    return {};
  }
}

// ---------- Formatting ----------

export function localDateParts(utc: string): [number, number, number] {
  const s = new Intl.DateTimeFormat("en-CA", { timeZone: SKY_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(utc));
  const [y, m, d] = s.split("-").map(Number);
  return [y, m, d];
}

// Links from results to reading pages, only for texts that are approved (an unapproved page is never linked).
export async function readingLinks(): Promise<Record<string, string>> {
  const [placements, signs, yearly] = await Promise.all([getTexts("placements"), getTexts("signs"), getTexts("yearly-2027")]);
  const links: Record<string, string> = {};
  for (const [body, sign] of PLACEMENTS) {
    const slug = placementSlug(body, sign);
    if (placements[slug]) links[`${body}|${sign}`] = `/placements/${slug}`;
  }
  for (const slug of Object.keys(signs)) links[`sign|${slug}`] = `/signs/${slug}`;
  for (const slug of Object.keys(yearly)) links[`yearly|${slug}`] = `/horoscope/${slug}/2027`;
  return links;
}

export function formatEt(utc: string): string {
  return `${new Intl.DateTimeFormat("en-US", { timeZone: SKY_TZ, year: "numeric", month: "short", day: "numeric", hour: "numeric",
    minute: "2-digit" }).format(new Date(utc))} ${SKY_TZ_LABEL}`;
}

export function formatDateEt(utc: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: SKY_TZ, year: "numeric", month: "short", day: "numeric" }).format(new Date(utc));
}

// Degrees within the sign, as 13°02′.
export function formatDegree(d: number): string {
  let deg = Math.floor(d);
  let min = Math.round((d - deg) * 60);
  if (min === 60) { deg += 1; min = 0; }
  return `${deg}°${String(min).padStart(2, "0")}′`;
}

export const ord = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;

// Solar house of `sign` for someone with the Sun in `from` (from = 1st house).
export const solarHouse = (from: string, sign: string) =>
  ((SIGNS.indexOf(sign as Sign) - SIGNS.indexOf(from as Sign) + 12) % 12) + 1;

// Angle between two signs, as the aspect their Sun signs make.
export const SIGN_DISTANCE = ["the same sign (conjunct)", "next door (30°, semi-sextile)", "a sextile apart (60°)",
  "a square apart (90°)", "a trine apart (120°)", "a quincunx apart (150°)", "opposite (180°)"];
export function signDistance(a: string, b: string): number {
  const d = Math.abs(SIGNS.indexOf(a as Sign) - SIGNS.indexOf(b as Sign));
  return Math.min(d, 12 - d);
}

// ---------- Sitemaps ----------

const HUBS: Record<EvergreenSet, string> = { signs: "/signs", "yearly-2027": "/signs", compatibility: "/compatibility", placements: "/placements", events: "/events",
  "life-path": "/life-path-number", "chinese-zodiac": "/chinese-zodiac" };
const valid: Record<EvergreenSet, (slug: string) => boolean> = {
  signs: (s) => !!signFromSlug(s),
  "yearly-2027": (s) => !!signFromSlug(s),
  compatibility: (s) => !!pairFromSlug(s),
  placements: (s) => !!placementFromSlug(s),
  events: (s) => /^(full-moon|blue-moon|mercury-retrograde|solar-eclipse|lunar-eclipse)-[a-z]+-20(26|27|28)$/.test(s),
  "life-path": (s) => LIFE_PATH_NUMBERS.includes(s),
  "chinese-zodiac": (s) => !!animalFromSlug(s),
};
const pathFor = (set: EvergreenSet, slug: string) =>
  set === "yearly-2027" ? `/horoscope/${slug}/2027` : `${HUBS[set]}/${slug}`;

export const EVERGREEN_SITEMAPS: { path: string; sets: EvergreenSet[] }[] = [
  { path: "/sitemaps/signs.xml", sets: ["signs", "yearly-2027"] },
  { path: "/sitemaps/compatibility.xml", sets: ["compatibility"] },
  { path: "/sitemaps/placements.xml", sets: ["placements"] },
  { path: "/sitemaps/events.xml", sets: ["events"] },
  { path: "/sitemaps/life-path.xml", sets: ["life-path"] },
  { path: "/sitemaps/chinese-zodiac.xml", sets: ["chinese-zodiac"] },
];

// Approved pages of the sets, plus their hub, with real modified dates. Empty when nothing is approved.
export async function evergreenSitemapPages(sets: EvergreenSet[]): Promise<{ path: string; title: string; updated: string }[]> {
  const pages = (
    await Promise.all(
      sets.map(async (set) =>
        Object.entries(await getTexts(set))
          .filter(([slug]) => valid[set](slug))
          .map(([slug, t]) => ({ path: pathFor(set, slug), title: t.title, updated: t.updated })),
      ),
    )
  ).flat();
  if (!pages.length) return [];
  const hub = { path: HUBS[sets[0]], title: "Hub", updated: pages.map((p) => p.updated).sort().at(-1)! };
  return [hub, ...pages];
}
