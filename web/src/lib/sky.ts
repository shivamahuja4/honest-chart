import { cacheLife, cacheTag } from "next/cache";

// Daily sky facts from the engine. Pages that show "today" are cached under the "daily" tag and rebuilt once a
// day by the cron route (src/app/api/cron/daily), never on a timer. Horoscope times are given in US Eastern time.

export const SKY_TZ = "America/New_York";
export const SKY_TZ_LABEL = "ET";
export const DAILY_TAG = "daily";

export type SkyTime = { utc: string; local: string; local_time: string };
export type SkyPosition = { name: string; longitude: number; retrograde: boolean; sign: string; display: string };
export type Sky = {
  date: string;
  timezone: string;
  noon_positions: SkyPosition[];
  moon: { sign_at_start: string; sign_at_end: string; phase_at_noon: string; illumination_pct_at_noon: number };
  ingresses: (SkyTime & { body: string; sign: string; retrograde: boolean })[];
  aspects: (SkyTime & { a: string; b: string; aspect: string })[];
  stations: (SkyTime & { body: string; direction: "retrograde" | "direct"; sign: string })[];
  lunar_phases: (SkyTime & { phase: string; sign: string })[];
};

const ENGINE_URL = (process.env.ENGINE_URL ?? "http://127.0.0.1:8000").replace(/\/$/, "");

// The calendar date in the horoscope time zone, as YYYY-MM-DD.
export function localDate(now: Date, tz = SKY_TZ): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

async function fetchSky(date: string): Promise<Sky> {
  const r = await fetch(`${ENGINE_URL}/api/sky?date=${date}&tz=${encodeURIComponent(SKY_TZ)}`);
  if (!r.ok) throw new Error(`Engine /api/sky answered ${r.status} for ${date}`);
  return r.json();
}

// Today's sky, worked out when the cache is (re)built, then kept until the daily cron marks it stale.
// If the engine can't be reached (for example while both projects deploy at once), the page says so and the
// cache retries after a minute instead of keeping that state for a day.
export async function getTodaysSky(): Promise<Sky | null> {
  "use cache";
  cacheTag(DAILY_TAG);
  try {
    const sky = await fetchSky(localDate(new Date()));
    cacheLife({ stale: 300, revalidate: 31_536_000, expire: 31_536_000 }); // no timer: the daily cron rebuilds it
    return sky;
  } catch (e) {
    console.error("Daily sky unavailable", e);
    cacheLife({ stale: 30, revalidate: 60, expire: 300 });
    return null;
  }
}

export function formatTime(t: SkyTime): string {
  const [h, m] = t.local_time.split(":").map(Number);
  const suffix = h < 12 ? "AM" : "PM";
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${suffix} ${SKY_TZ_LABEL}`;
}

export function formatLongDate(date: string): string {
  return new Intl.DateTimeFormat("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }).format(
    new Date(`${date}T12:00:00Z`),
  );
}

type Event = { time: SkyTime; text: string; kind: string };

// Every timed event of the day in one list, in plain words.
export function dayEvents(sky: Sky): Event[] {
  const events: Event[] = [
    ...sky.lunar_phases.map((p) => ({ time: p, kind: "phase", text: `${cap(p.phase)} in ${p.sign}` })),
    ...sky.stations.map((s) => ({ time: s, kind: "station", text: `${s.body} turns ${s.direction} in ${s.sign}` })),
    ...sky.ingresses.map((i) => ({ time: i, kind: "ingress", text: `${i.body} ${i.retrograde ? "moves back into" : "enters"} ${i.sign}` })),
    ...sky.aspects.map((a) => ({ time: a, kind: "aspect", text: `${a.a} ${a.aspect} ${a.b}` })),
  ];
  return events.sort((x, y) => x.time.utc.localeCompare(y.time.utc));
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
