import { cacheLife, cacheTag } from "next/cache";

import { SIGNS } from "./chart";
import { DAILY_TAG, SKY_TZ, type SkyTime, localDate } from "./sky";

// Sun-sign horoscopes. Facts come from the engine (/api/sky/signs); the reviewed texts come from the private
// content repo (horoscopes/daily/YYYY-MM-DD.json), served as static JSON by its Vercel project (CONTENT_URL).
// Only days marked "approved" are shown. Both are cached under the daily tag and rebuilt by the cron.

export type SignSlug = Lowercase<(typeof SIGNS)[number]>;
export const SIGN_SLUGS = SIGNS.map((s) => s.toLowerCase() as SignSlug);
export const signFromSlug = (slug: string) => SIGNS.find((s) => s.toLowerCase() === slug) ?? null;

type Event = SkyTime & { house: number };
export type SignFacts = {
  ruler: string;
  ruler_position: { sign: string; house: number; retrograde: boolean };
  moon: { house_at_start: number; house_at_end: number };
  in_your_sign: string[];
  ingresses: (Event & { body: string; sign: string; retrograde: boolean })[];
  aspects: (SkyTime & { a: string; b: string; aspect: string; involves_ruler: boolean; houses: number[] })[];
  stations: (Event & { body: string; direction: string; sign: string; is_ruler: boolean })[];
  lunar_phases: (Event & { phase: string; sign: string })[];
};
export type DayFacts = { date: string; timezone: string; signs: Record<string, SignFacts> };
export type Reading = { text: string };

const ENGINE_URL = (process.env.ENGINE_URL ?? "http://127.0.0.1:8000").replace(/\/$/, "");
// Approved texts only, published as static JSON by the Vercel project built from the private content repo
// (its build.mjs drops every draft). No token needed.
const CONTENT_URL = (process.env.CONTENT_URL ?? "https://honest-chart-content.vercel.app").replace(/\/$/, "");

export function dayOffset(offset: number): string {
  const d = new Date(`${localDate(new Date())}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

async function engineFacts(date: string): Promise<DayFacts> {
  const r = await fetch(`${ENGINE_URL}/api/sky/signs?date=${date}&tz=${encodeURIComponent(SKY_TZ)}`);
  if (!r.ok) throw new Error(`Engine /api/sky/signs answered ${r.status} for ${date}`);
  return r.json();
}

async function approvedTexts(date: string): Promise<Record<string, Reading> | null> {
  const r = await fetch(`${CONTENT_URL}/horoscopes/daily/${date}.json`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Content site answered ${r.status} for ${date}`);
  const doc = await r.json();
  return doc.status === "approved" ? doc.signs : null;
}

// One day (0 = today, 1 = tomorrow in US Eastern time): facts for every sign plus approved texts, if any.
export async function getHoroscopeDay(offset: 0 | 1): Promise<{ facts: DayFacts; texts: Record<string, Reading> | null } | null> {
  "use cache";
  cacheTag(DAILY_TAG);
  const date = dayOffset(offset);
  try {
    const [facts, texts] = await Promise.all([engineFacts(date), approvedTexts(date)]);
    cacheLife({ stale: 300, revalidate: 31_536_000, expire: 31_536_000 }); // no timer: the daily cron rebuilds it
    return { facts, texts };
  } catch (e) {
    console.error("Horoscope day unavailable", e);
    cacheLife({ stale: 30, revalidate: 60, expire: 300 });
    return null;
  }
}
