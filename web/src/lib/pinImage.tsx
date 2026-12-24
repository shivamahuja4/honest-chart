import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";

import { SIGNS } from "./chart";
import { GLYPH_PATHS } from "./pinGlyphs";
import type { Pin, PinPalette, PinRow } from "./pins";
import { SITE } from "./site";

// Pinterest pictures, 1000 x 1500 (the 2:3 shape Pinterest asks for). Drawn from shapes and text only: no photos and
// no generated art. Text is 32 px or larger so it reads on a phone, where a pin is about a third of this width.

const W = 1000;
const H = 1500;

type Colors = { bg: string; soft: string; text: string; muted: string; accent: string };
const PALETTES: Record<PinPalette, Colors> = {
  fire: { bg: "#7b2a1a", soft: "#92392a", text: "#fff4e6", muted: "#f3d5bd", accent: "#f7b767" },
  earth: { bg: "#2c4433", soft: "#3a5642", text: "#f6f1df", muted: "#d3dcc4", accent: "#e2c878" },
  air: { bg: "#f4e2b4", soft: "#ecd394", text: "#2a2216", muted: "#5b4a2b", accent: "#944a12" },
  water: { bg: "#123a4c", soft: "#1c4d62", text: "#ebf6f6", muted: "#b9d8dc", accent: "#86d6d2" },
  night: { bg: "#14111c", soft: "#2c2440", text: "#f1ecf7", muted: "#cfc5dd", accent: "#c7a6f2" },
  cream: { bg: "#fbf8f3", soft: "#efe7f8", text: "#1f1b16", muted: "#5c5349", accent: "#6b3fa0" },
};

const font = (file: string) => readFile(join(process.cwd(), "src/assets/fonts", file));

function Glyph({ name, size, color }: { name: string; size: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      <path d={GLYPH_PATHS[name]} fill={color} />
    </svg>
  );
}

// A chart wheel: twelve segments, the pin's sign picked out, its symbol in the middle.
function Wheel({ name, c, size }: { name: string; c: Colors; size: number }) {
  const at = (r: number, deg: number) => [250 + r * Math.cos((deg * Math.PI) / 180), 250 - r * Math.sin((deg * Math.PI) / 180)].map((n) => n.toFixed(1)).join(" ");
  const i = SIGNS.indexOf(name as (typeof SIGNS)[number]);
  const from = 180 + i * 30; // Aries starts at the left and the signs run counter-clockwise, as in a chart
  return (
    <div style={{ display: "flex", position: "relative", width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <svg width={size} height={size} viewBox="0 0 500 500" style={{ position: "absolute", left: 0, top: 0 }}>
        <circle cx="250" cy="250" r="244" fill="none" stroke={c.accent} strokeWidth="3" />
        <circle cx="250" cy="250" r="196" fill={c.soft} stroke={c.accent} strokeWidth="3" />
        {i >= 0 ? <path d={`M ${at(196, from)} L ${at(244, from)} A 244 244 0 0 0 ${at(244, from + 30)} L ${at(196, from + 30)} A 196 196 0 0 1 ${at(196, from)} Z`} fill={c.accent} /> : null}
        {SIGNS.map((s, k) => <path key={s} d={`M ${at(196, k * 30)} L ${at(244, k * 30)}`} stroke={c.accent} strokeWidth="3" />)}
      </svg>
      <Glyph name={name} size={size * 0.44} color={c.text} />
    </div>
  );
}

function Pair({ names, c }: { names: string[]; c: Colors }) {
  return (
    <div style={{ display: "flex", justifyContent: "center" }}>
      {names.map((n, i) => (
        <div key={i} style={{ display: "flex", width: 380, height: 380, borderRadius: 190, border: `4px solid ${c.accent}`, alignItems: "center",
          justifyContent: "center", marginLeft: i ? -56 : 0, background: i ? "transparent" : c.soft }}>
          <Glyph name={n} size={180} color={c.text} />
        </div>
      ))}
    </div>
  );
}

function RowMark({ list, c }: { list?: string; c: Colors }) {
  if (list === "full-moons-2027") return <div style={{ display: "flex", width: 34, height: 34, borderRadius: 17, background: c.accent, marginRight: 24 }} />;
  if (list === "new-moons-2027") return <div style={{ display: "flex", width: 34, height: 34, borderRadius: 17, border: `4px solid ${c.accent}`, marginRight: 24 }} />;
  return null;
}

export async function pinImage(pin: Pin, rows: PinRow[]): Promise<ArrayBuffer> {
  const { kicker, heading, sub, lines = [], glyphs = [], palette, dates } = pin.image;
  const c = PALETTES[palette] ?? PALETTES.night;
  const [serif, sans, sansBold] = await Promise.all([font("fraunces-latin-600-normal.woff"), font("inter-latin-500-normal.woff"), font("inter-latin-600-normal.woff")]);
  const tall = rows.length > 8;
  const art = glyphs.length > 0;
  const headingSize = heading.length <= 12 ? 144 : art || rows.length ? (heading.length <= 22 ? 104 : 84) : 124; // words-only pins go bigger
  const lineSize = art ? (glyphs.length === 2 ? 48 : 40) : 56;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: c.bg, color: c.text, padding: "72px 72px 60px", fontFamily: "Inter" }}>
        <div style={{ display: "flex", fontSize: 46, fontWeight: 600, letterSpacing: 4, color: c.accent }}>{kicker.toUpperCase()}</div>
        {art ? (
          <div style={{ display: "flex", justifyContent: "center", marginTop: 36 }}>
            {glyphs.length === 1 ? <Wheel name={glyphs[0]} c={c} size={430} /> : <Pair names={glyphs} c={c} />}
          </div>
        ) : null}
        <div style={{ display: "flex", fontFamily: "Fraunces", fontSize: headingSize, lineHeight: 1.05, marginTop: art ? 30 : 28 }}>{heading}</div>
        {sub ? <div style={{ display: "flex", fontSize: 42, lineHeight: 1.3, color: c.muted, marginTop: 22 }}>{sub}</div> : null}
        {rows.length ? (
          <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, justifyContent: "space-between", margin: "36px 0 30px" }}>
            {rows.map((r, i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: tall ? 40 : 46,
                borderTop: `2px solid ${c.soft}`, paddingTop: tall ? 12 : 26 }}>
                <div style={{ display: "flex", alignItems: "center" }}><RowMark list={dates} c={c} />{r.label}</div>
                <div style={{ display: "flex", fontWeight: 600, color: c.accent }}>{r.value}</div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, justifyContent: "center", padding: "24px 0" }}>
            {lines.map((l, i) => (
              <div key={i} style={{ display: "flex", fontSize: lineSize, lineHeight: 1.28, marginTop: i ? lineSize * 0.5 : 0 }}>
                <div style={{ display: "flex", width: 14, height: 14, borderRadius: 7, background: c.accent, marginTop: lineSize * 0.64 - 7, marginRight: 24, flexShrink: 0 }} />
                <div style={{ display: "flex", flex: 1 }}>{l}</div>
              </div>
            ))}
          </div>
        )}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: `3px solid ${c.accent}`, paddingTop: 26, fontSize: 34 }}>
          <div style={{ display: "flex", fontWeight: 600 }}>{SITE.url.replace(/^https?:\/\//, "")}</div>
          {rows.length ? <div style={{ display: "flex", fontSize: 32, color: c.muted }}>US Eastern dates</div> : null}
        </div>
      </div>
    ),
    {
      width: W,
      height: H,
      fonts: [
        { name: "Fraunces", data: serif, weight: 600 },
        { name: "Inter", data: sans, weight: 500 },
        { name: "Inter", data: sansBold, weight: 600 },
      ],
    },
  ).arrayBuffer();
}
