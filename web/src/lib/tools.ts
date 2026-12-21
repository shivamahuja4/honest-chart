import { cacheLife, cacheTag } from "next/cache";

import { type Almanac, type Lunation, type Retrograde, getAlmanac } from "./evergreen";
import { DAILY_TAG, SKY_TZ, type SkyTime, localDate } from "./sky";
import { RETRO_PLANETS, type RetroPlanet } from "./toolsData";

export * from "./toolsData";

// Single-purpose tools: the Moon pages, the retrograde pages and the calculators.
//
// Every URL pattern here is finite and fixed in code (CLAUDE.md, cost guards):
//   /moon (1, rebuilt daily), /moon/<month>-<year> for 2026 to 2028 (36), /retrograde (1, daily),
//   /retrograde/<planet> (8, daily), /calculators (1) and /calculators/<tool> (CALCULATORS, 14),
//   /zodiac-sign-dates (1, daily), /chinese-zodiac (1).

const ENGINE_URL = (process.env.ENGINE_URL ?? "http://127.0.0.1:8000").replace(/\/$/, "");
const FOREVER = { stale: 300, revalidate: 31_536_000, expire: 31_536_000 }; // no timer

// ---------- Today ----------

// Today's date in US Eastern time, frozen until the daily cron marks the "daily" tag stale.
export async function getToday(): Promise<string> {
  "use cache";
  cacheTag(DAILY_TAG);
  cacheLife(FOREVER);
  return localDate(new Date(), SKY_TZ);
}

// ---------- Moon ----------

export type MoonDay = {
  date: string;
  phase: string;
  elongation: number;
  illumination_pct: number;
  waxing: boolean;
  sign_at_noon: string;
  ingress: (SkyTime & { sign: string }) | null;
};
export type MoonPhaseEvent = SkyTime & { phase: string; sign: string };
export type MoonCalendar = { year: number; month: number; timezone: string; days: MoonDay[]; phases: MoonPhaseEvent[] };

// While the engine can't answer (the site and engine deploy together, and the site can build first against the old
// engine), these return null with a one-minute cache, and the page says so; the real data then replaces it.
const RETRY = { stale: 30, revalidate: 60, expire: 300 };

// A month's Moon never changes, so it is cached for good once fetched.
export async function getMoonCalendar(year: number, month: number): Promise<MoonCalendar | null> {
  "use cache";
  try {
    const r = await fetch(`${ENGINE_URL}/api/moon-calendar?year=${year}&month=${month}&tz=${encodeURIComponent(SKY_TZ)}`);
    if (!r.ok) throw new Error(`Engine /api/moon-calendar answered ${r.status} for ${year}-${month}`);
    const cal: MoonCalendar = await r.json();
    cacheLife(FOREVER);
    return cal;
  } catch (e) {
    console.error("Moon calendar unavailable", e);
    cacheLife(RETRY);
    return null;
  }
}

// The next new and full Moon at or after a moment, from the almanac.
export function nextLunations(a: Almanac, afterUtc: string): { next: Lunation[]; nextNew?: Lunation; nextFull?: Lunation } {
  const next = a.lunations.filter((l) => l.utc >= afterUtc);
  return { next, nextNew: next.find((l) => l.phase === "new moon"), nextFull: next.find((l) => l.phase === "full moon") };
}

// ---------- Retrogrades ----------

export type RetroStatus = { planet: RetroPlanet; current: Retrograde | null; next: Retrograde | null; periods: Retrograde[] };

// Whether each planet is retrograde at `nowUtc`, from the almanac's stations (exact to the second).
export function retroStatus(a: Almanac, planet: RetroPlanet, nowUtc: string): RetroStatus {
  const periods = a.retrogrades[planet] ?? [];
  const current =
    periods.find((r) => (r.station_retrograde ?? "") <= nowUtc && (r.station_direct === null || r.station_direct > nowUtc)) ?? null;
  const next = periods.find((r) => r.station_retrograde !== null && r.station_retrograde > nowUtc) ?? null;
  return { planet, current, next, periods };
}

// The almanac and today's moment together, for pages rebuilt once a day.
export async function getRetroStatuses(): Promise<{ today: string; asOf: string; statuses: RetroStatus[] }> {
  "use cache";
  cacheTag(DAILY_TAG);
  cacheLife(FOREVER);
  const a = await getAlmanac();
  const asOf = new Date().toISOString();
  return { today: localDate(new Date(), SKY_TZ), asOf, statuses: RETRO_PLANETS.map((p) => retroStatus(a, p, asOf)) };
}

// ---------- Chinese zodiac ----------

export type ChineseYear = { year: number; starts: string; ends: string; animal: string; element: string; yin_yang: string };

export async function getChineseYears(): Promise<ChineseYear[] | null> {
  "use cache";
  try {
    const r = await fetch(`${ENGINE_URL}/api/chinese-years`);
    if (!r.ok) throw new Error(`Engine /api/chinese-years answered ${r.status}`);
    const years: ChineseYear[] = (await r.json()).years;
    cacheLife(FOREVER);
    return years;
  } catch (e) {
    console.error("Chinese years unavailable", e);
    cacheLife(RETRY);
    return null;
  }
}

