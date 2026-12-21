import { SIGNS } from "./chart";
import type { Almanac, Period } from "./evergreen";
import { SKY_TZ } from "./sky";

// Birthday pages: one per calendar day, 366 fixed URLs (/birthday/january-1 ... /birthday/december-31, Feb 29 included).
// Every fact comes from the engine's almanac (the exact minute the Sun changes sign, 2026 to 2028) or the calendar.

export const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
  "November", "December"] as const;
const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export const BIRTHDAY_YEARS = [2026, 2027, 2028];

export type Birthday = { month: number; day: number; slug: string; label: string };
export const BIRTHDAYS: Birthday[] = MONTH_NAMES.flatMap((name, m) =>
  Array.from({ length: DAYS_IN_MONTH[m] }, (_, i) => ({
    month: m + 1,
    day: i + 1,
    slug: `${name.toLowerCase()}-${i + 1}`,
    label: `${name} ${i + 1}`,
  })),
);
export const birthdayFromSlug = (slug: string) => BIRTHDAYS.find((b) => b.slug === slug) ?? null;
export const birthdayFor = (month: number, day: number) => BIRTHDAYS.find((b) => b.month === month && b.day === day) ?? null;

// Modern birthstones by month (Jewelers of America list, as published by the American Gem Society).
export const BIRTHSTONES = ["Garnet", "Amethyst", "Aquamarine and bloodstone", "Diamond", "Emerald", "Pearl, moonstone and alexandrite",
  "Ruby", "Peridot, spinel and sardonyx", "Sapphire", "Opal and tourmaline", "Topaz and citrine", "Turquoise, zircon and tanzanite"];

// Decans by triplicity: each sign splits into three 10° parts, ruled by the three signs of its element in zodiac order.
export function decanSign(sign: string, decan: number): string {
  const i = SIGNS.indexOf(sign as (typeof SIGNS)[number]);
  return SIGNS[(i + 4 * (decan - 1)) % 12];
}

// UTC instant of a wall-clock time in US Eastern (the site's sky time zone), DST-aware.
function etInstant(y: number, m: number, d: number, hh = 0, mm = 0): number {
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: SKY_TZ, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric",
    hour: "numeric", minute: "numeric" }).formatToParts(new Date(guess));
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  const shown = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  return guess - (shown - guess);
}

export type BirthdayYear = {
  year: number;
  exists: boolean; // Feb 29 exists only in 2028
  weekday?: string;
  sign?: string; // sign all day (Eastern time)
  change?: { from: string; to: string; utc: string }; // the Sun changes sign during the day
  degree?: number; // Sun's degree in its sign at noon Eastern, interpolated between the exact ingresses (within about 0.1°)
};

const periodAt = (periods: Period[], t: number) =>
  periods.find((p) => (p.start ? Date.parse(p.start) <= t : true) && (p.end ? t < Date.parse(p.end) : true));

export function birthdayYears(almanac: Almanac, b: Birthday): BirthdayYear[] {
  const sun = almanac.sign_periods.Sun;
  return BIRTHDAY_YEARS.map((year) => {
    const exists = new Date(Date.UTC(year, b.month - 1, b.day)).getUTCDate() === b.day;
    if (!exists) return { year, exists };
    const start = etInstant(year, b.month, b.day);
    const end = etInstant(year, b.month, b.day + 1);
    const noon = etInstant(year, b.month, b.day, 12);
    const weekday = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(year, b.month - 1, b.day)));
    const ingress = sun.find((p) => p.start && Date.parse(p.start) >= start && Date.parse(p.start) < end);
    const p = periodAt(sun, noon);
    let degree: number | undefined;
    if (p?.start && p.end) degree = (30 * (noon - Date.parse(p.start))) / (Date.parse(p.end) - Date.parse(p.start));
    if (ingress) {
      const before = periodAt(sun, Date.parse(ingress.start!) - 60_000);
      return { year, exists, weekday, change: { from: before?.sign ?? "", to: ingress.sign, utc: ingress.start! }, degree };
    }
    return { year, exists, weekday, sign: p?.sign, degree };
  });
}

export type BirthdaySummary = {
  signs: string[]; // every sign the Sun is in on this date across the years, in zodiac order around the year boundary
  cusp: boolean; // the Sun changes sign on this date in at least one year
  decans: number[]; // decans of the main sign seen at noon Eastern (1, 2 or 3)
  mainSign: string; // the sign for most of the day in most years
};

export function summarize(years: BirthdayYear[]): BirthdaySummary {
  const seen = years.filter((y) => y.exists);
  const signs = [...new Set(seen.flatMap((y) => (y.change ? [y.change.from, y.change.to] : [y.sign!])))];
  const cusp = seen.some((y) => y.change);
  // Main sign: the noon sign, which the degree belongs to, most often across years.
  const noonSigns = seen.map((y) => (y.change ? (new Date(y.change.utc).getTime() <= noonOf(y) ? y.change.to : y.change.from) : y.sign!));
  const mainSign = mode(noonSigns);
  const decans = [...new Set(seen.filter((_, i) => noonSigns[i] === mainSign && seen[i].degree !== undefined)
    .flatMap((y) => decansNear(y.degree!)))].sort();
  // Order signs as they come in the year: the one the day starts in first.
  signs.sort((a, b) => order(a, signs) - order(b, signs));
  return { signs, cusp, decans, mainSign };
}

function noonOf(y: BirthdayYear): number {
  // Only used to compare with an ingress on the same day: noon Eastern of that date.
  const d = new Date(y.change!.utc);
  const local = new Intl.DateTimeFormat("en-CA", { timeZone: SKY_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  const [yy, mm, dd] = local.split("-").map(Number);
  return etInstant(yy, mm, dd, 12);
}

function mode(xs: string[]): string {
  const n = new Map<string, number>();
  for (const x of xs) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

// Decan(s) for a degree, allowing for the ~0.1° interpolation error and the day's own 1° of motion near a boundary.
function decansNear(deg: number): number[] {
  const out = new Set<number>();
  for (const d of [deg - 0.5, deg, deg + 0.5]) if (d >= 0 && d < 30) out.add(Math.floor(d / 10) + 1);
  return [...out];
}

function order(sign: string, signs: string[]): number {
  if (signs.length < 2) return 0;
  const [a, b] = signs.map((s) => SIGNS.indexOf(s as (typeof SIGNS)[number]));
  const i = SIGNS.indexOf(sign as (typeof SIGNS)[number]);
  // Two neighbours: the earlier one in the zodiac comes first (Pisces before Aries across the wrap).
  const first = (a + 1) % 12 === b ? a : b;
  return i === first ? 0 : 1;
}
