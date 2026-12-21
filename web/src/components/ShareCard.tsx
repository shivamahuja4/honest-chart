"use client";

import { useRef, useState } from "react";

import { SITE } from "@/lib/site";

// A result as a picture people can post or send: portrait 1080x1350, drawn as SVG so the download is exactly what
// is on screen. Sharing uses the phone's share sheet (with the image where the browser allows files), or copies the
// link. The link and the image carry only the result (a sign, a number), never birth details.

const W = 1080;
const H = 1350;

export type ShareCardProps = {
  kicker: string; // "MY RISING SIGN"
  title: string; // "Virgo"
  glyph?: string; // shown before the title
  lines?: string[]; // up to 5 short lines under the title
  fileName: string; // "my-rising-sign"
  shareText: string; // text for the share sheet
  sharePath: string; // path (and #fragment) the shared link opens
  button?: string;
};

function wrap(text: string, max: number): string[] {
  const words = text.split(" ");
  const out: string[] = [];
  let line = "";
  for (const w of words) {
    if ((line + " " + w).trim().length > max) {
      if (line) out.push(line);
      line = w;
    } else line = (line + " " + w).trim();
  }
  if (line) out.push(line);
  return out;
}

function CardSvg({ kicker, title, glyph, lines = [] }: ShareCardProps) {
  const titleSize = title.length > 14 ? 92 : 128;
  const body = lines.slice(0, 5).flatMap((l) => wrap(l, 34)).slice(0, 9);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} xmlns="http://www.w3.org/2000/svg" className="h-auto w-full" aria-hidden="true">
      <rect width={W} height={H} rx={48} fill="#14111c" />
      <circle cx={W - 140} cy={170} r={300} fill="#2c2440" />
      <circle cx={120} cy={H - 160} r={180} fill="#1f1a2b" />
      <text x={80} y={170} fill="#c7a6f2" fontSize={40} fontFamily="Georgia, serif" letterSpacing={3}>{kicker.toUpperCase()}</text>
      {glyph ? <text x={80} y={360} fill="#c7a6f2" fontSize={150} fontFamily="Georgia, serif">{glyph}</text> : null}
      <text x={80} y={glyph ? 530 : 400} fill="#f1ecf7" fontSize={titleSize} fontFamily="Georgia, serif">{title}</text>
      {body.map((l, i) => (
        <text key={i} x={80} y={(glyph ? 650 : 520) + i * 62} fill="#d9d0e6" fontSize={44} fontFamily="Helvetica, Arial, sans-serif">{l}</text>
      ))}
      <text x={80} y={H - 80} fill="#b8aec7" fontSize={36} fontFamily="Helvetica, Arial, sans-serif">
        {SITE.url.replace(/^https?:\/\//, "")}
      </text>
    </svg>
  );
}

async function toPng(svg: SVGSVGElement): Promise<Blob> {
  const data = new XMLSerializer().serializeToString(svg);
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(data)}`;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  canvas.getContext("2d")!.drawImage(img, 0, 0, W, H);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no image"))), "image/png"));
}

export function ShareCard(props: ShareCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [note, setNote] = useState("");
  const url = () => `${window.location.origin}${props.sharePath}`;

  async function share() {
    const svg = ref.current?.querySelector("svg");
    try {
      if (svg && navigator.canShare) {
        const file = new File([await toPng(svg)], `${props.fileName}.png`, { type: "image/png" });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: props.kicker, text: `${props.shareText} ${url()}` });
          return;
        }
      }
      if (navigator.share) {
        await navigator.share({ title: props.kicker, text: props.shareText, url: url() });
        return;
      }
      await navigator.clipboard.writeText(url());
      setNote("Link copied. It holds your result only, no birth details.");
    } catch (e) {
      if ((e as DOMException).name !== "AbortError") setNote(url());
    }
  }

  async function download() {
    const svg = ref.current?.querySelector("svg");
    if (!svg) return;
    const a = document.createElement("a");
    a.download = `${props.fileName}.png`;
    a.href = URL.createObjectURL(await toPng(svg));
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  return (
    <details className="mt-4">
      <summary className="cursor-pointer text-[0.9375rem] font-medium text-accent">Share card</summary>
      <div ref={ref} className="mx-auto mt-3 max-w-xs">
        <CardSvg {...props} />
      </div>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        <button type="button" onClick={share} className="min-h-11 rounded-full bg-accent px-5 font-medium text-accent-text hover:opacity-90">
          {props.button ?? "Share"}
        </button>
        <button type="button" onClick={download} className="min-h-11 rounded-full border border-border px-5 font-medium hover:bg-surface-2">
          Download image
        </button>
      </div>
      {note ? <p className="mt-2 break-all text-center text-sm text-muted" role="status">{note}</p> : null}
    </details>
  );
}
