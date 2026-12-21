import { SIGNS } from "./chart";

// Shared results travel after "#" (never sent to a server) as  r&k=<what>&v=<value>. Only values from fixed lists
// are accepted, so a link can't put arbitrary text on our page, and no birth details are ever in it.
const ANIMALS = ["Rat", "Ox", "Tiger", "Rabbit", "Dragon", "Snake", "Horse", "Goat", "Monkey", "Rooster", "Dog", "Pig"];
const ELEMENTS = ["Wood", "Fire", "Earth", "Metal", "Water"];
const LIFE_PATHS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "11", "22", "33"];

export const RESULT_KINDS: Record<string, { label: string; ok: (v: string) => boolean }> = {
  sun: { label: "zodiac sign", ok: (v) => (SIGNS as readonly string[]).includes(v) },
  rising: { label: "rising sign", ok: (v) => (SIGNS as readonly string[]).includes(v) },
  midheaven: { label: "Midheaven", ok: (v) => (SIGNS as readonly string[]).includes(v) },
  moon: { label: "Moon sign", ok: (v) => (SIGNS as readonly string[]).includes(v) },
  mercury: { label: "Mercury sign", ok: (v) => (SIGNS as readonly string[]).includes(v) },
  venus: { label: "Venus sign", ok: (v) => (SIGNS as readonly string[]).includes(v) },
  mars: { label: "Mars sign", ok: (v) => (SIGNS as readonly string[]).includes(v) },
  "north-node": { label: "North Node", ok: (v) => (SIGNS as readonly string[]).includes(v) },
  chiron: { label: "Chiron sign", ok: (v) => (SIGNS as readonly string[]).includes(v) },
  lilith: { label: "Lilith sign", ok: (v) => (SIGNS as readonly string[]).includes(v) },
  "life-path": { label: "life path number", ok: (v) => LIFE_PATHS.includes(v) },
  chinese: { label: "Chinese zodiac sign", ok: (v) => { const [e, a] = v.split(" "); return ELEMENTS.includes(e) && ANIMALS.includes(a); } },
};

export const kindForFocus = (focus: string) =>
  ({ Ascendant: "rising", Midheaven: "midheaven", Moon: "moon", Mercury: "mercury", Venus: "venus", Mars: "mars",
    "North Node": "north-node", Chiron: "chiron", Lilith: "lilith" })[focus] ?? null;

export const encodeResult = (kind: string, value: string) => `r&${new URLSearchParams({ k: kind, v: value }).toString()}`;

export function decodeResult(hash: string): { kind: string; label: string; value: string } | null {
  const raw = hash.replace(/^#/, "");
  if (!raw.startsWith("r&")) return null;
  const p = new URLSearchParams(raw.slice(2));
  const kind = p.get("k") ?? "";
  const value = p.get("v") ?? "";
  const k = RESULT_KINDS[kind];
  return k && k.ok(value) ? { kind, label: k.label, value } : null;
}
