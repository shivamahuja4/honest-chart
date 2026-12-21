"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { ShareCard } from "@/components/ShareCard";
import { type Chart, type ChartInput, type Point, SIGN_GLYPHS, SIGNS, glyph } from "@/lib/chart";
import { encodeResult, kindForFocus } from "@/lib/sharedResult";

// The one result a calculator page is about (rising sign, Venus sign, Saturn return...), shown above the full chart.

const g = (sign: string) => SIGN_GLYPHS[SIGNS.indexOf(sign as (typeof SIGNS)[number])];
const ord = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;
const neighbour = (sign: string, step: number) => SIGNS[(SIGNS.indexOf(sign as (typeof SIGNS)[number]) + step + 12) % 12];

function Card({ label, sign, detail, focus, children }: { label: string; sign: string; detail?: string; focus: string; children?: React.ReactNode }) {
  const kind = kindForFocus(focus);
  const path = typeof window === "undefined" ? "" : window.location.pathname;
  return (
    <section aria-labelledby="focus-h" className="rounded-2xl border border-accent bg-accent-soft p-5">
      <h2 id="focus-h" className="text-[0.9375rem] font-medium text-muted">{label}</h2>
      <p className="mt-1 font-display text-4xl font-semibold">
        <span aria-hidden="true" className="text-accent">{g(sign)} </span>{sign}
      </p>
      {detail ? <p className="mt-1 text-[0.9375rem] tabular-nums">{detail}</p> : null}
      {children}
      {kind ? (
        <ShareCard kicker={label.replace(/^Your/, "My")} title={sign} glyph={g(sign)} lines={detail ? [detail] : []} fileName={label.toLowerCase().replace(/\s+/g, "-")}
          shareText={`${label.replace(/^Your/, "My")}: ${sign}. Find yours, free:`} sharePath={`${path}#${encodeResult(kind, sign)}`} button={`Share my ${label.replace(/^Your /, "")}`} />
      ) : null}
    </section>
  );
}

function edgeNote(p: Point, what: string) {
  if (p.degree < 2) return `It sits just ${p.display.split(" ")[0]} into ${p.sign}: if your birth time is even a few minutes early, your ${what} could be ${neighbour(p.sign, -1)}. Check the time on your birth certificate.`;
  if (p.degree > 28) return `It sits near the end of ${p.sign}: if your birth time is even a few minutes late, your ${what} could be ${neighbour(p.sign, 1)}. Check the time on your birth certificate.`;
  return null;
}

type SaturnReturn = {
  natal_saturn: { sign: string; display: string };
  returns: { number: number; passes: { utc: string; retrograde: boolean; age_years: number }[] }[];
};

function SaturnReturnResult({ input }: { input: ChartInput }) {
  const [data, setData] = useState<SaturnReturn | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    fetch("/api/engine/saturn-return", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) })
      .then(async (r) => {
        if (!live) return;
        if (r.ok) setData(await r.json());
        else setError(r.status === 429 ? "Too many requests: please wait a minute and try again." : "We couldn't work out your Saturn return. Please try again.");
      })
      .catch(() => live && setError("We couldn't reach the chart engine. Please try again."));
    return () => {
      live = false;
    };
  }, [input]);
  if (error) return <p className="text-danger">{error}</p>;
  if (!data) return <p role="status" className="text-muted">Finding your Saturn return…</p>;
  const fmt = (utc: string) => new Intl.DateTimeFormat("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: input.timezone }).format(new Date(utc));
  return (
    <section aria-labelledby="focus-h" className="rounded-2xl border border-accent bg-accent-soft p-5">
      <h2 id="focus-h" className="font-display text-2xl font-semibold">Your Saturn returns</h2>
      <p className="mt-1 text-[0.9375rem]">Your natal Saturn: <strong>{data.natal_saturn.display}</strong>. These are the exact days Saturn comes back to that degree.</p>
      <ol className="mt-4 grid gap-4">
        {data.returns.filter((r) => r.passes.length).map((r) => (
          <li key={r.number}>
            <h3 className="font-semibold">{ord(r.number)} Saturn return, age {Math.floor(r.passes[0].age_years)}{r.passes.length > 1 ? ` to ${Math.floor(r.passes.at(-1)!.age_years)}` : ""}</h3>
            <ul className="mt-1 list-disc pl-5">
              {r.passes.map((p) => (
                <li key={p.utc}>{fmt(p.utc)}{p.retrograde ? " (Saturn retrograde, crossing back)" : ""}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-sm text-muted">
        Astrologers usually feel a return from when Saturn enters your Saturn sign until it leaves it, a span of about two
        and a half years around these dates. Dates are in your birth place&apos;s time zone.
      </p>
    </section>
  );
}

export function FocusResult({ chart, input, focus, links }: { chart: Chart; input: ChartInput; focus: string; links: Record<string, string> }) {
  if (focus === "Big Three") return null; // the Big Three card below is the result
  if (focus === "Saturn return") return <SaturnReturnResult input={input} />;
  if (focus === "Ascendant" || focus === "Midheaven") {
    const what = focus === "Ascendant" ? "rising sign" : "Midheaven";
    if (!chart.angles) {
      return (
        <section aria-labelledby="focus-h" className="rounded-2xl border border-border bg-surface p-5">
          <h2 id="focus-h" className="font-display text-xl font-semibold">Your {what} needs a birth time</h2>
          <p className="mt-1 text-[0.9375rem]">The {what} moves through every sign in a day, so it can&apos;t be found from the date alone. Your Sun and Moon are below.</p>
        </section>
      );
    }
    const p = focus === "Ascendant" ? chart.angles.ascendant : chart.angles.midheaven;
    const note = edgeNote(p, what);
    const link = links[`${focus === "Ascendant" ? "Rising" : "Midheaven"}|${p.sign}`];
    return (
      <Card focus={focus} label={`Your ${what}`} sign={p.sign} detail={`${focus} at ${p.display}`}>
        {note ? <p className="mt-2 text-[0.9375rem]">{note}</p> : null}
        {link ? <p className="mt-3"><Link href={link} className="text-accent underline">Read about {focus === "Ascendant" ? "rising" : "Midheaven"} in {p.sign}</Link></p> : null}
      </Card>
    );
  }
  const body = chart.bodies.find((b) => b.name === focus);
  if (!body) return null;
  if (focus === "Moon" && !chart.time_known && chart.moon_range?.sign_changes) {
    const [a, b] = [chart.moon_range.start.sign, chart.moon_range.end.sign];
    return (
      <section aria-labelledby="focus-h" className="rounded-2xl border border-accent bg-accent-soft p-5">
        <h2 id="focus-h" className="text-[0.9375rem] font-medium text-muted">Your Moon sign</h2>
        <p className="mt-1 font-display text-3xl font-semibold">{a} or {b}</p>
        <p className="mt-2 text-[0.9375rem]">The Moon moved from {a} into {b} on your birthday, so your birth time decides it. If you know roughly when you were born, add the time above.</p>
      </section>
    );
  }
  const link = links[`${focus}|${body.sign}`];
  const house = body.house ? `, in your ${ord(body.house)} house` : "";
  const south = focus === "North Node" ? chart.bodies.find((b) => b.name === "South Node") : null;
  return (
    <Card focus={focus} label={`Your ${focus} sign`} sign={body.sign} detail={`${glyph(focus).trim()} ${focus} at ${body.display}${house}${body.retrograde && focus !== "North Node" && focus !== "Lilith" ? ", retrograde" : ""}`}>
      {south ? <p className="mt-2 text-[0.9375rem]">Your South Node is opposite, in {south.sign} ({south.display}{south.house ? `, ${ord(south.house)} house` : ""}).</p> : null}
      {!chart.time_known ? <p className="mt-2 text-sm text-muted">Without a birth time we can&apos;t give the house. The sign is the same all day{focus === "Moon" ? "" : " unless it was changing sign that day, which is rare"}.</p> : null}
      {link ? <p className="mt-3"><Link href={link} className="text-accent underline">Read about {focus} in {body.sign}</Link></p> : null}
    </Card>
  );
}
