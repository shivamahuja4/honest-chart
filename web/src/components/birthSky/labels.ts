import type { LabelSpot } from "./scene";

// Name tags for the planets, placed so they do not cover each other. Each tag prefers the side it had last frame, so
// tags stay still while the sky turns.
export type Placed = { x: number; y: number };
type Side = "below" | "above" | "right" | "left";
const SIDES: Side[] = ["below", "above", "right", "left"];
const COMPASS = new Set(["N", "E", "S", "W"]);

export function placeLabels(spots: Map<string, LabelSpot>, size: (name: string) => { w: number; h: number }, last: Map<string, Side>, order: string[]): Map<string, Placed> {
  const out = new Map<string, Placed>(), taken: [number, number, number, number][] = [];
  const hit = (a: [number, number, number, number]) => taken.some((b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]);
  // Tags keep off the planets themselves, not only off each other.
  const discs = [...spots].filter(([, s]) => s.visible && s.r > 2 && !s.inner);
  for (const name of order) {
    const s = spots.get(name);
    if (!s?.visible) continue;
    const { w, h } = size(name), gap = s.r + 5;
    if (s.inner) {
      out.set(name, { x: s.inner.x - w / 2, y: s.inner.y - h / 2 });
      continue;
    }
    const onDisc = (b: [number, number, number, number]) =>
      discs.some(([n, d]) => n !== name && b[0] < d.x + d.r && b[2] > d.x - d.r && b[1] < d.y + d.r && b[3] > d.y - d.r);
    const box = (side: Side): [number, number, number, number] => {
      const x = side === "right" ? s.x + gap : side === "left" ? s.x - gap - w : s.x - w / 2;
      const y = side === "below" ? s.y + gap : side === "above" ? s.y - gap - h : s.y - h / 2;
      return [x, y, x + w, y + h];
    };
    const prefer = last.get(name) ?? "below";
    const side = COMPASS.has(name) ? "below" : [prefer, ...SIDES.filter((d) => d !== prefer)].find((d) => !hit(box(d)) && !onDisc(box(d)));
    if (!side) continue;
    last.set(name, side);
    const b = box(side);
    taken.push(b);
    out.set(name, { x: b[0], y: b[1] });
  }
  return out;
}
export type { Side };
