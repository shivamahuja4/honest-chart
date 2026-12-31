// Spread crowded glyphs apart around a chart wheel while keeping their order. `minGap` is in degrees.
export function spread(lons: number[], minGap: number): number[] {
  const order = lons.map((l, i) => ({ l, i })).sort((a, b) => a.l - b.l);
  const pos = order.map((o) => o.l);
  for (let pass = 0; pass < 30; pass++) {
    let moved = false;
    for (let k = 0; k < pos.length; k++) {
      const next = (k + 1) % pos.length;
      let gap = pos[next] - pos[k];
      if (next === 0) gap += 360;
      if (gap < minGap && pos.length > 1) {
        const push = (minGap - gap) / 2;
        pos[k] -= push;
        pos[next] += push;
        moved = true;
      }
    }
    if (!moved) break;
  }
  const out = new Array<number>(lons.length);
  order.forEach((o, k) => (out[o.i] = pos[k]));
  return out;
}
