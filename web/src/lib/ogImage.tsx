import { ImageResponse } from "next/og";

import { SITE } from "./site";

// Link preview images (1200x630) for chat apps and search. Built once at build time; colours match the share cards.
export const OG_SIZE = { width: 1200, height: 630 };

export function ogImage(kicker: string, title: string, line?: string) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between",
        background: "#14111c", padding: 72, fontFamily: "serif" }}>
        <div style={{ display: "flex", fontSize: 34, letterSpacing: 3, color: "#c7a6f2" }}>{kicker.toUpperCase()}</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: title.length > 28 ? 64 : 88, color: "#f1ecf7", lineHeight: 1.1 }}>{title}</div>
          {line ? <div style={{ display: "flex", marginTop: 24, fontSize: 38, color: "#d9d0e6" }}>{line}</div> : null}
        </div>
        <div style={{ display: "flex", fontSize: 30, color: "#b8aec7" }}>{SITE.url.replace(/^https?:\/\//, "")}</div>
      </div>
    ),
    OG_SIZE,
  );
}
