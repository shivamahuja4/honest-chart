// Shapes returned by the chart engine (engine/main.py) and the fixed zodiac facts the chart pages use.
// Interpretation texts do not live here (see CLAUDE.md); these are reference facts only.

export type Point = { longitude: number; sign: string; sign_index: number; degree: number; display: string };
export type Body = Point & { name: string; speed: number; retrograde: boolean; house: number | null };
export type Cusp = Point & { house: number };
export type Aspect = { a: string; b: string; aspect: string; angle: number; orb: number; applying: boolean };

export type HouseSystem = "placidus" | "whole_sign" | "koch" | "equal" | "porphyry";
export type NodeType = "true" | "mean";

export type ChartInput = {
  date: string; // YYYY-MM-DD
  time: string | null; // HH:MM local clock time, null when unknown
  timezone: string;
  latitude: number;
  longitude: number;
  house_system: HouseSystem;
  node: NodeType;
  ambiguous?: "earlier" | "later";
};

export type Chart = {
  moment: { local: string; utc: string; utc_offset: string };
  time_known: boolean;
  settings: { house_system: string; node: string; ephemeris: string };
  bodies: Body[];
  angles: { ascendant: Point; midheaven: Point; descendant: Point; imum_coeli: Point } | null;
  houses: { requested: string; used: string; fallback_reason: string | null; cusps: Cusp[] } | null;
  aspects: Aspect[];
  moon_range: { start: Point; end: Point; sign_changes: boolean } | null;
};

export type City = { name: string; country: string; admin1: string; lat: number; lon: number; timezone: string };

export type EngineError = { code: string; message: string; options?: { choice: "earlier" | "later"; utc_offset: string }[] | null };

export const SIGNS = [
  "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
  "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces",
] as const;

// U+FE0E asks for the text form of each symbol, so phones don't swap in coloured emoji.
const T = "︎";
export const SIGN_GLYPHS = ["♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓"].map((g) => g + T);

export const BODY_GLYPHS: Record<string, string> = {
  Sun: "☉", Moon: "☽", Mercury: "☿", Venus: "♀", Mars: "♂", Jupiter: "♃", Saturn: "♄",
  Uranus: "♅", Neptune: "♆", Pluto: "♇", "North Node": "☊", "South Node": "☋",
  Chiron: "⚷", Lilith: "⚸", "Part of Fortune": "⊗", Ascendant: "AC", Midheaven: "MC",
};
export const glyph = (name: string) => (BODY_GLYPHS[name] ?? name.slice(0, 2)) + (BODY_GLYPHS[name]?.length === 1 ? T : "");

// Element, modality and traditional/modern ruler: standard Western tables (e.g. Hand, "Horoscope Symbols").
export const SIGN_FACTS: Record<string, { element: string; modality: string; ruler: string }> = {
  Aries: { element: "Fire", modality: "Cardinal", ruler: "Mars" },
  Taurus: { element: "Earth", modality: "Fixed", ruler: "Venus" },
  Gemini: { element: "Air", modality: "Mutable", ruler: "Mercury" },
  Cancer: { element: "Water", modality: "Cardinal", ruler: "Moon" },
  Leo: { element: "Fire", modality: "Fixed", ruler: "Sun" },
  Virgo: { element: "Earth", modality: "Mutable", ruler: "Mercury" },
  Libra: { element: "Air", modality: "Cardinal", ruler: "Venus" },
  Scorpio: { element: "Water", modality: "Fixed", ruler: "Mars (modern: Pluto)" },
  Sagittarius: { element: "Fire", modality: "Mutable", ruler: "Jupiter" },
  Capricorn: { element: "Earth", modality: "Cardinal", ruler: "Saturn" },
  Aquarius: { element: "Air", modality: "Fixed", ruler: "Saturn (modern: Uranus)" },
  Pisces: { element: "Water", modality: "Mutable", ruler: "Jupiter (modern: Neptune)" },
};

export const HOUSE_SYSTEM_LABELS: Record<HouseSystem, string> = {
  placidus: "Placidus",
  whole_sign: "Whole Sign",
  koch: "Koch",
  equal: "Equal",
  porphyry: "Porphyry",
};

export const ASPECT_GLYPHS: Record<string, string> = {
  conjunction: "☌", sextile: "⚹", square: "□", trine: "△", opposition: "☍",
};

// Share links keep everything after "#", which browsers never send to a server.
// Chart link: the birth details, so the chart can be redrawn. Big Three link: signs only, no birth data.
export function encodeChartFragment(input: ChartInput, place: string): string {
  const p = new URLSearchParams({
    d: input.date, tz: input.timezone, lat: String(input.latitude), lon: String(input.longitude),
    hs: input.house_system, n: input.node, p: place,
  });
  if (input.time) p.set("t", input.time);
  if (input.ambiguous) p.set("a", input.ambiguous);
  return `c&${p.toString()}`;
}

export function decodeFragment(hash: string):
  | { kind: "chart"; input: ChartInput; place: string }
  | { kind: "big3"; sun: string; moon: string | null; rising: string | null }
  | null {
  const raw = hash.replace(/^#/, "");
  if (raw.startsWith("c&")) {
    const p = new URLSearchParams(raw.slice(2));
    const lat = Number(p.get("lat")), lon = Number(p.get("lon"));
    const date = p.get("d") ?? "", tz = p.get("tz") ?? "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !tz || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    const hs = p.get("hs") as HouseSystem;
    const a = p.get("a");
    return {
      kind: "chart",
      place: p.get("p") ?? "",
      input: {
        date, timezone: tz, latitude: lat, longitude: lon,
        time: /^\d{2}:\d{2}$/.test(p.get("t") ?? "") ? p.get("t") : null,
        house_system: hs in HOUSE_SYSTEM_LABELS ? hs : "placidus",
        node: p.get("n") === "mean" ? "mean" : "true",
        ambiguous: a === "earlier" || a === "later" ? a : undefined,
      },
    };
  }
  if (raw.startsWith("b3&")) {
    const p = new URLSearchParams(raw.slice(3));
    const ok = (s: string | null) => (s && (SIGNS as readonly string[]).includes(s) ? s : null);
    const sun = ok(p.get("sun"));
    if (!sun) return null;
    return { kind: "big3", sun, moon: ok(p.get("moon")), rising: ok(p.get("rising")) };
  }
  return null;
}

export function encodeBigThreeFragment(sun: string, moon: string | null, rising: string | null): string {
  const p = new URLSearchParams({ sun });
  if (moon) p.set("moon", moon);
  if (rising) p.set("rising", rising);
  return `b3&${p.toString()}`;
}

// The Moon's sign when it is certain: always with a known time, or when it stayed in one sign all day.
export function bigThree(chart: Chart) {
  const sun = chart.bodies.find((b) => b.name === "Sun")!;
  const moon = chart.bodies.find((b) => b.name === "Moon")!;
  const moonSure = chart.time_known || !chart.moon_range?.sign_changes;
  return {
    sun: sun.sign,
    moon: moonSure ? moon.sign : null,
    moonOptions: moonSure ? null : [chart.moon_range!.start.sign, chart.moon_range!.end.sign],
    rising: chart.angles?.ascendant.sign ?? null,
  };
}
