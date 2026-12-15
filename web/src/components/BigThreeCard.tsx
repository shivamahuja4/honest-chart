"use client";

import { useRef, useState } from "react";

import { SIGN_FACTS, SIGN_GLYPHS, SIGNS, encodeBigThreeFragment } from "@/lib/chart";
import { SITE } from "@/lib/site";

// The Big Three as a shareable card. The share link carries only the three signs (after "#"), never birth
// details. The image is drawn from the same SVG, so what people download is what they see.

type Props = { sun: string; moon: string | null; moonOptions?: string[] | null; rising: string | null };

const W = 1080;
const H = 1080;
const g = (sign: string) => SIGN_GLYPHS[SIGNS.indexOf(sign as (typeof SIGNS)[number])];

function CardSvg({ sun, moon, moonOptions, rising }: Props) {
  const rows: [string, string, string][] = [
    ["Sun", sun, "who you are becoming"],
    ["Moon", moon ?? (moonOptions ? moonOptions.join(" or ") : "?"), "what you need to feel safe"],
    ["Rising", rising ?? "Add a birth time", "how you meet the world"],
  ];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} xmlns="http://www.w3.org/2000/svg" className="h-auto w-full" aria-hidden="true">
      <rect width={W} height={H} rx={48} fill="#14111c" />
      <circle cx={W - 120} cy={140} r={260} fill="#2c2440" />
      <text x={80} y={150} fill="#c7a6f2" fontSize={40} fontFamily="Georgia, serif" letterSpacing={2}>
        MY BIG THREE
      </text>
      {rows.map(([label, sign, hint], i) => {
        const y = 330 + i * 230;
        const known = (SIGNS as readonly string[]).includes(sign);
        return (
          <g key={label}>
            <text x={80} y={y - 40} fill="#b8aec7" fontSize={34} fontFamily="Helvetica, Arial, sans-serif">
              {label} · {hint}
            </text>
            <text x={80} y={y + 40} fill="#f1ecf7" fontSize={known ? 96 : 64} fontFamily="Georgia, serif">
              {known ? `${g(sign)} ${sign}` : sign}
            </text>
          </g>
        );
      })}
      <text x={80} y={H - 70} fill="#b8aec7" fontSize={32} fontFamily="Helvetica, Arial, sans-serif">
        {SITE.url.replace(/^https?:\/\//, "")}
      </text>
    </svg>
  );
}

export function BigThreeCard(props: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const [note, setNote] = useState("");

  const link = () => `${window.location.origin}/birth-chart#${encodeBigThreeFragment(props.sun, props.moon, props.rising)}`;

  async function share() {
    const url = link();
    const text = `My Big Three: ${props.sun} Sun, ${props.moon ?? "?"} Moon, ${props.rising ?? "?"} rising.`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "My Big Three", text, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setNote("Link copied. It holds your three signs only, no birth details.");
    } catch {
      setNote(url);
    }
  }

  async function download() {
    const svg = wrap.current?.querySelector("svg");
    if (!svg) return;
    const data = new XMLSerializer().serializeToString(svg);
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(data)}`;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    canvas.getContext("2d")!.drawImage(img, 0, 0, W, H);
    const a = document.createElement("a");
    a.download = "my-big-three.png";
    a.href = canvas.toDataURL("image/png");
    a.click();
  }

  return (
    <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <div className="grid gap-3 sm:grid-cols-3">
        {(
          [
            ["Sun", props.sun],
            ["Moon", props.moon],
            ["Rising", props.rising],
          ] as const
        ).map(([label, sign]) => (
          <div key={label} className="rounded-xl bg-surface-2 p-4">
            <p className="text-sm text-muted">{label}</p>
            {sign ? (
              <>
                <p className="mt-1 font-display text-2xl font-semibold">
                  <span aria-hidden="true" className="text-accent">{g(sign)} </span>
                  {sign}
                </p>
                <p className="mt-1 text-sm text-muted">
                  {SIGN_FACTS[sign].element} · {SIGN_FACTS[sign].modality} · ruled by {SIGN_FACTS[sign].ruler}
                </p>
              </>
            ) : label === "Moon" && props.moonOptions ? (
              <p className="mt-1 font-display text-xl font-semibold">{props.moonOptions.join(" or ")}</p>
            ) : (
              <p className="mt-1 text-[0.9375rem] text-muted">Needs a birth time</p>
            )}
          </div>
        ))}
      </div>
      <details className="mt-4">
        <summary className="cursor-pointer text-[0.9375rem] font-medium text-accent">Share card</summary>
        <div ref={wrap} className="mx-auto mt-3 max-w-xs">
          <CardSvg {...props} />
        </div>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <button type="button" onClick={share} className="min-h-11 rounded-full bg-accent px-5 font-medium text-accent-text hover:opacity-90">
            Share my Big Three
          </button>
          <button type="button" onClick={download} className="min-h-11 rounded-full border border-border px-5 font-medium hover:bg-surface-2">
            Download image
          </button>
        </div>
        {note ? <p className="mt-2 break-all text-center text-sm text-muted" role="status">{note}</p> : null}
      </details>
    </div>
  );
}
