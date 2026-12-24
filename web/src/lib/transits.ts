import type { Chart } from "./chart";

// Shapes and wording shared by the personal transit pages (/transits and /my-chart). Engine: engine/relations.py.

export type Stamp = { utc: string; local: string; local_time: string };
export type Exact = Stamp & { transit: string; natal: string; aspect: string; natal_sign: string };
export type Active = { transit: string; natal: string; aspect: string; orb: number; applying: boolean; retrograde: boolean; natal_sign: string; transit_sign: string };
export type Position = { name: string; sign: string; display: string; retrograde: boolean; natal_house: number | null };
export type Day = {
  date: string; timezone: string; time_known: boolean; exact: Exact[]; active: Active[]; positions: Position[];
  moon: { sign_at_start: string; sign_at_end: string; house_at_start: number | null; house_at_end: number | null };
};
export type Transits = Day & { natal: Chart };

export type AheadExact = Exact & { transit_sign: string; retrograde: boolean };
export type AheadHouse = Stamp & { transit: string; house: number; retrograde: boolean };
export type AheadMoon = Stamp & { phase: "new moon" | "full moon"; sign: string; display: string; house: number | null };
export type Ahead = { start: string; end: string; timezone: string; exact: AheadExact[]; houses: AheadHouse[]; moons: AheadMoon[] };
export type MyChartData = { natal: Chart; today: Day; ahead: Ahead };

export const ord = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;
export const clock = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};
/** The visitor's own calendar day. Browser only: never call it while rendering on the server. */
export const today = () => new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
export const shift = (iso: string, days: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const format = (iso: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { ...o, timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));
export const longDate = (iso: string) => format(iso, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
export const shortDate = (iso: string) => format(iso, { weekday: "short", month: "short", day: "numeric" });
export const birthDate = (iso: string) => format(iso, { month: "long", day: "numeric", year: "numeric" });

// What each house covers: the standard Western topics, as reference facts (not interpretation texts).
export const HOUSE_TOPICS = [
  "you and how you come across", "what you own and value", "talking, learning and siblings", "home and family",
  "fun, creativity and romance", "daily work and routines", "partners and close one-to-one ties", "trust and what you share with others",
  "travel, study and beliefs", "career and public life", "friends and groups", "rest, privacy and your inner life",
];
export const houseTopic = (n: number) => HOUSE_TOPICS[n - 1];

const SLOW = new Set(["Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"]);
export type Highlight = Stamp & { icon: string; text: string; note?: string };

/** The few dates worth remembering: new and full Moons, planets changing house, and exact aspects by the slow planets. */
export function highlights(ahead: Ahead): Highlight[] {
  const at = (e: Stamp) => ({ utc: e.utc, local: e.local, local_time: e.local_time });
  return [
    ...ahead.moons.map((m) => ({
      ...at(m), icon: "Moon", text: `${m.phase === "new moon" ? "New Moon" : "Full Moon"} in ${m.sign}`,
      note: m.house ? `In your ${ord(m.house)} house: ${houseTopic(m.house)}` : undefined,
    })),
    ...ahead.houses.map((h) => ({
      ...at(h), icon: h.transit, text: `${h.transit} ${h.retrograde ? "moves back into" : "enters"} your ${ord(h.house)} house`,
      note: `The part of your chart about ${houseTopic(h.house)}`,
    })),
    ...ahead.exact.filter((e) => SLOW.has(e.transit)).map((e) => ({
      ...at(e), icon: e.transit, text: `${e.transit} ${e.aspect} your ${e.natal}`,
      note: "A slow planet, so you may notice this for days or weeks either side",
    })),
  ].sort((a, b) => a.utc.localeCompare(b.utc));
}

/** Splits dated events into runs of seven days counted from `start`, leaving out empty weeks. */
export function byWeek<T extends Stamp>(start: string, events: T[]): { from: string; events: T[] }[] {
  const weeks = new Map<number, T[]>();
  for (const e of events) {
    const k = Math.floor((Date.parse(`${e.local.slice(0, 10)}T12:00:00Z`) - Date.parse(`${start}T12:00:00Z`)) / (7 * 86_400_000));
    weeks.set(k, [...(weeks.get(k) ?? []), e]);
  }
  return [...weeks].sort(([a], [b]) => a - b).map(([k, list]) => ({ from: shift(start, 7 * k), events: list }));
}
