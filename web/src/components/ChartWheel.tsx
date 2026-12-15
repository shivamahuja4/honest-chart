import { type Chart, SIGN_GLYPHS, glyph } from "@/lib/chart";

// The chart wheel, drawn as plain SVG from engine numbers. The Ascendant sits at 9 o'clock and the zodiac runs
// counter-clockwise, the usual Western layout. Without a birth time there are no houses, so 0° Aries sits at
// 9 o'clock instead. Text tables below the wheel carry the same data for screen readers.

const SIZE = 600;
const C = SIZE / 2;
const R_OUT = 292;
const R_SIGN = 250; // inner edge of the zodiac ring
const R_HOUSE = 226; // inner edge of the house-number ring
const R_BODY = 196;
const R_ASPECT = 150;
const MIN_GAP = 8; // degrees kept between neighbouring glyphs

function polar(r: number, lon: number, rot: number) {
  const a = ((180 + lon - rot) * Math.PI) / 180;
  return { x: C + r * Math.cos(a), y: C - r * Math.sin(a) };
}

// Spread crowded glyphs apart while keeping their order; the tick on the ring still marks the true degree.
function spread(lons: number[]): number[] {
  const order = lons.map((l, i) => ({ l, i })).sort((a, b) => a.l - b.l);
  const pos = order.map((o) => o.l);
  for (let pass = 0; pass < 30; pass++) {
    let moved = false;
    for (let k = 0; k < pos.length; k++) {
      const next = (k + 1) % pos.length;
      let gap = pos[next] - pos[k];
      if (next === 0) gap += 360;
      if (gap < MIN_GAP && pos.length > 1) {
        const push = (MIN_GAP - gap) / 2;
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

const HARD = new Set(["square", "opposition"]);

export function ChartWheel({ chart }: { chart: Chart }) {
  const rot = chart.angles?.ascendant.longitude ?? 0;
  const bodies = chart.bodies;
  const shown = spread(bodies.map((b) => b.longitude));
  const byName = Object.fromEntries(bodies.map((b) => [b.name, b]));
  const lines = chart.aspects.filter((a) => a.aspect !== "conjunction" && byName[a.a] && byName[a.b]);

  const label = chart.angles
    ? `Birth chart wheel. Ascendant ${chart.angles.ascendant.display}, Midheaven ${chart.angles.midheaven.display}.`
    : "Birth chart wheel for noon, without houses because the birth time is unknown.";

  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={label} className="mx-auto h-auto w-full max-w-[560px] text-text">
      <circle cx={C} cy={C} r={R_OUT} fill="var(--surface)" stroke="var(--border)" strokeWidth={1.5} />
      <circle cx={C} cy={C} r={R_SIGN} fill="var(--bg)" stroke="var(--border)" />
      {chart.houses ? <circle cx={C} cy={C} r={R_HOUSE} fill="none" stroke="var(--border)" /> : null}
      <circle cx={C} cy={C} r={R_ASPECT} fill="var(--surface)" stroke="var(--border)" />

      {/* Zodiac ring: sign boundaries and glyphs */}
      {SIGN_GLYPHS.map((g, i) => {
        const a = polar(R_SIGN, i * 30, rot);
        const b = polar(R_OUT, i * 30, rot);
        const t = polar((R_SIGN + R_OUT) / 2, i * 30 + 15, rot);
        return (
          <g key={i}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--border)" />
            <text x={t.x} y={t.y} textAnchor="middle" dominantBaseline="central" fontSize={22} fill="var(--accent)">
              {g}
            </text>
          </g>
        );
      })}

      {/* House cusps and numbers */}
      {chart.houses?.cusps.map((cusp, i, all) => {
        const angle = cusp.house % 3 === 1; // 1, 4, 7, 10: the angles, drawn heavier
        const a = polar(R_ASPECT, cusp.longitude, rot);
        const b = polar(R_SIGN, cusp.longitude, rot);
        const next = all[(i + 1) % 12].longitude;
        const mid = cusp.longitude + (((next - cusp.longitude + 360) % 360) / 2);
        const n = polar((R_HOUSE + R_SIGN) / 2, mid, rot);
        return (
          <g key={cusp.house}>
            <line
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={angle ? "var(--text)" : "var(--border)"}
              strokeWidth={angle ? 1.75 : 1}
            />
            <text x={n.x} y={n.y} textAnchor="middle" dominantBaseline="central" fontSize={13} fill="var(--text-muted)">
              {cusp.house}
            </text>
          </g>
        );
      })}

      {/* Aspect lines */}
      {lines.map((a) => {
        const p = polar(R_ASPECT, byName[a.a].longitude, rot);
        const q = polar(R_ASPECT, byName[a.b].longitude, rot);
        return (
          <line
            key={`${a.a}-${a.b}`}
            x1={p.x}
            y1={p.y}
            x2={q.x}
            y2={q.y}
            stroke={HARD.has(a.aspect) ? "var(--aspect-hard)" : "var(--aspect-soft)"}
            strokeWidth={a.orb < 2 ? 1.6 : 1}
            strokeDasharray={a.aspect === "sextile" ? "4 3" : undefined}
          >
            <title>{`${a.a} ${a.aspect} ${a.b}, orb ${a.orb.toFixed(1)}°`}</title>
          </line>
        );
      })}

      {/* Bodies: a tick at the true degree, the glyph nudged apart when crowded */}
      {bodies.map((b, i) => {
        const t1 = polar(R_SIGN, b.longitude, rot);
        const t2 = polar(R_SIGN - 10, b.longitude, rot);
        const g = polar(R_BODY, shown[i], rot);
        const deg = polar(R_BODY - 24, shown[i], rot);
        const a1 = polar(R_ASPECT, b.longitude, rot);
        return (
          <g key={b.name}>
            <line x1={t1.x} y1={t1.y} x2={t2.x} y2={t2.y} stroke="var(--text)" strokeWidth={1.5} />
            <circle cx={a1.x} cy={a1.y} r={2} fill="var(--text-muted)" />
            <text x={g.x} y={g.y} textAnchor="middle" dominantBaseline="central" fontSize={b.name === "Part of Fortune" ? 18 : 21} fill="var(--text)">
              <title>{`${b.name} ${b.display}${b.retrograde ? " retrograde" : ""}`}</title>
              {glyph(b.name)}
            </text>
            <text x={deg.x} y={deg.y} textAnchor="middle" dominantBaseline="central" fontSize={12} fill="var(--text-muted)">
              {Math.floor(b.degree)}°{b.retrograde ? "℞" : ""}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
