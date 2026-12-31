import { type Chart, SIGNS } from "./chart.ts";

// The geometry behind the 3D birth sky, kept free of three.js so it can be tested on its own.
// The engine (engine/birth_sky.py) gives every position. This only turns directions into the local sky, so the picture
// and the engine's altitudes and azimuths must agree: src/lib/birthSky.test.ts checks that they do.

export type SkyBody = { latitude: number; distance_au: number | null; altitude: number | null; azimuth: number | null };
export type BirthSkyChart = Chart & {
  input: { latitude: number };
  sky: { obliquity: number; sidereal_deg: number | null; precession_deg: number; bodies: Record<string, SkyBody> };
};

export type Vec3 = [number, number, number];
const RAD = Math.PI / 180;

/** Unit vector in the ecliptic frame: +X at 0° Aries, +Z at the ecliptic's north pole. */
export function ecliptic(lon: number, lat = 0): Vec3 {
  const l = lon * RAD, b = lat * RAD;
  return [Math.cos(b) * Math.cos(l), Math.cos(b) * Math.sin(l), Math.sin(b)];
}

/**
 * Rows of the rotation from the ecliptic frame to the world the visitor stands in: +X east, +Y up, -Z north.
 * Without a birth time there is no horizon: the zodiac then lies level around the viewer.
 */
export function skyMatrix(c: Pick<BirthSkyChart, "sky" | "input">): [Vec3, Vec3, Vec3] {
  if (c.sky.sidereal_deg === null) return [[1, 0, 0], [0, 0, 1], [0, -1, 0]];
  const e = c.sky.obliquity * RAD, t = c.sky.sidereal_deg * RAD, p = c.input.latitude * RAD;
  const [se, ce, st, ct, sp, cp] = [Math.sin(e), Math.cos(e), Math.sin(t), Math.cos(t), Math.sin(p), Math.cos(p)];
  // Ecliptic to equatorial, then to the meridian (m), east (w) and celestial pole (q) directions.
  const m: Vec3 = [ct, st * ce, -st * se];
  const w: Vec3 = [-st, ct * ce, -ct * se];
  const q: Vec3 = [0, se, ce];
  const up = m.map((v, i) => v * cp + q[i] * sp) as Vec3;
  const north = m.map((v, i) => -v * sp + q[i] * cp) as Vec3;
  return [w, up, north.map((v) => -v) as Vec3];
}

export const apply = (m: [Vec3, Vec3, Vec3], v: Vec3): Vec3 => m.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]) as Vec3;

/** Altitude and azimuth (from north through east), in degrees, of a direction in the visitor's world. */
export function altAz(v: Vec3): { altitude: number; azimuth: number } {
  return { altitude: Math.asin(Math.max(-1, Math.min(1, v[1]))) / RAD, azimuth: ((Math.atan2(v[0], -v[2]) / RAD) + 360) % 360 };
}

const OBLIQUITY_J2000 = 23.4392911;
/** A J2000 catalogue star as a direction in the ecliptic frame of the birth date. */
export function starDirection(ra: number, dec: number, precession: number): Vec3 {
  const a = ra * RAD, d = dec * RAD, e = OBLIQUITY_J2000 * RAD;
  const x = Math.cos(d) * Math.cos(a), y = Math.cos(d) * Math.sin(a), z = Math.sin(d);
  const y2 = y * Math.cos(e) + z * Math.sin(e), z2 = -y * Math.sin(e) + z * Math.cos(e);
  const c = Math.cos(precession * RAD), s = Math.sin(precession * RAD);
  return [x * c - y2 * s, x * s + y2 * c, z2];
}

/** The planets are drawn far larger than life, so neighbours would overlap: nudge them until their discs clear. */
export function separate(dirs: Vec3[], radii: number[]): Vec3[] {
  const out = dirs.map((d) => [...d] as Vec3);
  for (let pass = 0; pass < 60; pass++) {
    let moved = false;
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const need = radii[i] + radii[j];
        let delta = out[j].map((v, k) => v - out[i][k]) as Vec3;
        let gap = Math.hypot(...delta);
        if (gap >= need) continue;
        if (gap < 1e-6) {
          delta = [-out[i][1], out[i][0], 1e-3]; // the same spot: part them along the zodiac
          gap = Math.hypot(...delta);
        }
        const actual = Math.hypot(...(out[j].map((v, k) => v - out[i][k]) as Vec3));
        const push = (need - actual) / 2 + 1e-4;
        for (let k = 0; k < 3; k++) {
          out[i][k] -= (delta[k] / gap) * push;
          out[j][k] += (delta[k] / gap) * push;
        }
        for (const n of [i, j]) {
          const len = Math.hypot(...out[n]);
          out[n] = out[n].map((v) => v / len) as Vec3;
        }
        moved = true;
      }
    }
    if (!moved) break;
  }
  return out;
}

const COMPASS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
export const compass = (azimuth: number) => COMPASS[Math.round(azimuth / 45) % 8];

/** Where a body stood, in words. Null without a birth time. */
export function whereInSky(b: SkyBody | undefined): string | null {
  if (!b || b.altitude === null || b.azimuth === null) return null;
  const deg = Math.round(Math.abs(b.altitude));
  if (deg <= 1) return `Right on the horizon, in the ${compass(b.azimuth)}`;
  if (b.altitude > 80) return "Almost straight overhead";
  return b.altitude > 0 ? `${deg}° above the horizon, in the ${compass(b.azimuth)}` : `${deg}° below the horizon, out of sight under your feet`;
}

// What each part of the chart is, and what Western astrology reads it for: reference facts, not a reading.
export const BODY_FACTS: Record<string, { what: string; reads: string }> = {
  Sun: { what: "Our star. Its path through the year is the zodiac.", reads: "identity and vitality" },
  Moon: { what: "Lit just as it was that day.", reads: "feelings, habits and home" },
  Mercury: { what: "The fastest planet, never far from the Sun.", reads: "how you think and talk" },
  Venus: { what: "The brightest planet in the sky.", reads: "love, taste and what you value" },
  Mars: { what: "The red planet.", reads: "drive, anger and desire" },
  Jupiter: { what: "The largest planet, about a year in each sign.", reads: "growth, luck and belief" },
  Saturn: { what: "The ringed planet, about two and a half years in each sign.", reads: "limits, work and time" },
  Uranus: { what: "About seven years in each sign, so you share it with people your age.", reads: "change and independence" },
  Neptune: { what: "About fourteen years in each sign, so a whole generation shares it.", reads: "dreams and ideals" },
  Pluto: { what: "The slowest of all, from about 12 to 30 years in a sign.", reads: "power and deep change" },
  Chiron: { what: "A small icy body between Saturn and Uranus.", reads: "old hurts and how you help others" },
  "North Node": { what: "Not a planet: a point where the Moon's path crosses the Sun's, going north. The two lines show the crossing.", reads: "the direction you grow in" },
  "South Node": { what: "Not a planet: the opposite crossing, where the Moon's path goes south. The two lines show it.", reads: "what already comes easily" },
  Lilith: { what: "Not a planet: the far point of the Moon's orbit, an empty spot in space.", reads: "what you refuse to tame" },
  "Part of Fortune": { what: "Not a planet: a point worked out from your Sun, Moon and rising degree.", reads: "ease and wellbeing" },
  Ascendant: { what: "The point of the zodiac coming up over the eastern horizon: your rising sign.", reads: "first impressions and your approach to life" },
  Midheaven: { what: "The point of the zodiac crossing the line from north to south: the top of your chart.", reads: "career and public life" },
};

export const signName = (lon: number) => SIGNS[Math.floor((((lon % 360) + 360) % 360) / 30)];
