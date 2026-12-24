import { cacheLife, cacheTag } from "next/cache";

import { EVERGREEN_TAG, formatDateEt, getAlmanac, localDateParts, type Almanac } from "./evergreen";
import { DAILY_TAG, localDate } from "./sky";

// Pinterest pins. Pinterest reads one RSS feed per board from this site and publishes new items itself (its own
// "auto-publish" feature), so there is no API key, no posting tool and nothing to pay for.
//
// The words come from the private content repo (pins.json, approved entries only). Dates shown on a pin never come from
// the text: a pin names a list in `dates` and the engine almanac fills it in.
//
// Cost guard: 3 feeds and one image per approved pin, capped at PINS_MAX. These are feeds and pictures, not pages: they
// are in no sitemap and every pin links to a page that already exists.

export const PINS_MAX = 600;
const FEED_ITEMS = 40;
export const PIN_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+){1,11}$/;

export const PIN_BOARDS = {
  "2027-horoscopes": "2027 Horoscopes by Zodiac Sign",
  "moon-and-retrogrades": "Moon Phases, Eclipses and Retrogrades 2027",
  "zodiac-and-birth-charts": "Zodiac Compatibility and Birth Charts",
} as const;
export type PinBoard = keyof typeof PIN_BOARDS;

export const PIN_PALETTES = ["fire", "earth", "air", "water", "night", "cream"] as const;
export type PinPalette = (typeof PIN_PALETTES)[number];

export type Pin = {
  slug: string;
  board: PinBoard;
  publish: string; // YYYY-MM-DD: the day it joins the feed
  title: string; // the pin's title on Pinterest
  description: string;
  link: string; // path on this site
  image: { kicker: string; heading: string; sub?: string; lines?: string[]; dates?: PinDates; glyphs?: string[]; palette: PinPalette };
};

const CONTENT_URL = (process.env.CONTENT_URL ?? "https://honest-chart-content.vercel.app").replace(/\/$/, "");

// Every approved pin, oldest first, including ones whose day has not come yet (their images can be checked early).
export async function getPins(): Promise<Pin[]> {
  "use cache";
  cacheTag(EVERGREEN_TAG);
  try {
    const r = await fetch(`${CONTENT_URL}/pins.json`);
    if (r.status === 404) {
      cacheLife({ stale: 300, revalidate: 31_536_000, expire: 31_536_000 });
      return [];
    }
    if (!r.ok) throw new Error(`Content site answered ${r.status} for pins.json`);
    const doc: Record<string, Omit<Pin, "slug"> & { status?: string }> = await r.json();
    const pins = Object.entries(doc)
      .filter(([slug, p]) => PIN_SLUG.test(slug) && p.status === "approved" && p.board in PIN_BOARDS && p.link?.startsWith("/") &&
        /^\d{4}-\d{2}-\d{2}$/.test(p.publish ?? "") && p.title && p.description && p.image?.heading)
      .map(([slug, p]) => ({ slug, board: p.board, publish: p.publish, title: p.title, description: p.description, link: p.link, image: p.image }))
      .sort((a, b) => a.publish.localeCompare(b.publish) || a.slug.localeCompare(b.slug));
    if (pins.length > PINS_MAX) console.error(`pins.json has ${pins.length} approved pins; only the newest ${PINS_MAX} are published`);
    cacheLife({ stale: 300, revalidate: 31_536_000, expire: 31_536_000 }); // no timer: the daily cron rebuilds it
    return pins.slice(-PINS_MAX);
  } catch (e) {
    console.error("Pins unavailable", e);
    cacheLife({ stale: 30, revalidate: 60, expire: 300 });
    return [];
  }
}

// Pins of one board whose day has come (US Eastern), newest first. Rebuilt once a day by the cron.
export async function getPublishedPins(board: PinBoard): Promise<Pin[]> {
  "use cache";
  cacheTag(DAILY_TAG, EVERGREEN_TAG);
  const all = await getPins();
  // An empty list means the content site did not answer or has no pins yet: look again soon, not tomorrow.
  if (all.length) cacheLife({ stale: 300, revalidate: 31_536_000, expire: 31_536_000 });
  else cacheLife({ stale: 30, revalidate: 60, expire: 300 });
  const today = localDate(new Date());
  return all.filter((p) => p.board === board && p.publish <= today).reverse().slice(0, FEED_ITEMS);
}

// ---------- Dates from the engine ----------

export const PIN_DATES = ["full-moons-2027", "new-moons-2027", "eclipses-2027", "mercury-retrograde-2027", "retrogrades-2027", "venus-signs-2027"] as const;
export type PinDates = (typeof PIN_DATES)[number];
export type PinRow = { label: string; value: string };

// "Jan 22" in US Eastern time, with the year only when it is not 2027.
const day = (utc: string) => formatDateEt(utc).replace(/, 2027$/, "");
const in2027 = (utc: string | null) => utc !== null && localDateParts(utc)[0] === 2027;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function pinRows(a: Almanac, list: PinDates): PinRow[] {
  const lunations = (phase: string) => a.lunations.filter((l) => l.phase === phase && in2027(l.utc)).map((l) => ({ label: l.sign, value: day(l.utc) }));
  const retrogrades = (planet: string) =>
    (a.retrogrades[planet] ?? []).filter((r) => r.station_retrograde && r.station_direct && (in2027(r.station_retrograde) || in2027(r.station_direct)));
  const span = (r: { station_retrograde: string | null; station_direct: string | null }) => `${day(r.station_retrograde!)} to ${day(r.station_direct!)}`;
  switch (list) {
    case "full-moons-2027": return lunations("full moon");
    case "new-moons-2027": return lunations("new moon");
    case "eclipses-2027": return a.eclipses.filter((e) => in2027(e.utc)).map((e) => ({ label: `${cap(e.type)} ${e.kind}, ${e.sign}`, value: day(e.utc) }));
    case "mercury-retrograde-2027":
      return retrogrades("Mercury").map((r) => ({ label: r.sign_at_retrograde === r.sign_at_direct ? `${r.sign_at_retrograde}` : `${r.sign_at_retrograde} to ${r.sign_at_direct}`, value: span(r) }));
    case "retrogrades-2027":
      return Object.keys(a.retrogrades).flatMap((planet) => retrogrades(planet).map((r) => ({ label: planet, value: span(r), at: r.station_retrograde! })))
        .sort((x, y) => x.at.localeCompare(y.at)).map(({ label, value }) => ({ label, value }));
    case "venus-signs-2027":
      return (a.sign_periods.Venus ?? []).filter((p) => in2027(p.start)).map((p) => ({ label: p.sign, value: day(p.start!) }));
  }
}

export const pinDatesFor = async (pin: Pin): Promise<PinRow[]> => (pin.image.dates ? pinRows(await getAlmanac(), pin.image.dates) : []);
