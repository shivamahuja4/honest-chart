"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import { type BirthValue, BirthInput } from "@/components/BirthInput";
import { ShareCard } from "@/components/ShareCard";
import { ASPECT_GLYPHS, type Point, SIGN_GLYPHS, SIGNS, glyph } from "@/lib/chart";
import { postEngine } from "@/lib/enginePost";

// The composite chart: one chart for the relationship itself, each point the midpoint of the two people's.
type Composite = { points: (Point & { name: string })[]; aspects: { a: string; b: string; aspect: string; orb: number }[]; moon_uncertain: boolean };
const g = (sign: string) => SIGN_GLYPHS[SIGNS.indexOf(sign as (typeof SIGNS)[number])];
const deg = (orb: number) => `${Math.floor(orb)}°${String(Math.round((orb % 1) * 60)).padStart(2, "0")}′`;

export function CompositeTool() {
  const [a, setA] = useState<BirthValue>(null);
  const [b, setB] = useState<BirthValue>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Composite | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!a || !b) return setError("Please fill in a date, a time (or tick “Time not known”) and a place from the list for both people.");
    setBusy(true);
    setError("");
    const r = await postEngine<Composite>("composite", { a: a.input, b: b.input }, ["a", "b"]);
    setBusy(false);
    if ("error" in r) return setError(r.error);
    setResult(r.data);
    requestAnimationFrame(() => ref.current?.focus());
  }

  const p = (n: string) => result?.points.find((x) => x.name === n);
  const sun = p("Sun"), moon = p("Moon"), asc = p("Ascendant");

  return (
    <div className="grid gap-8">
      <form onSubmit={onSubmit} noValidate className="grid gap-5">
        <div className="grid gap-5 lg:grid-cols-2">
          <BirthInput legend="Person 1" onChange={setA} />
          <BirthInput legend="Person 2" onChange={setB} />
        </div>
        <div>
          <button type="submit" disabled={busy} className="min-h-11 rounded-full bg-accent px-6 font-medium text-accent-text hover:opacity-90 disabled:opacity-60">
            {busy ? "Working it out…" : "Make our composite chart"}
          </button>
          <p className="mt-2 text-sm text-muted">Birth details are used for this chart only and are not stored.</p>
          <div aria-live="polite">{error ? <p className="mt-2 text-danger">{error}</p> : null}</div>
        </div>
      </form>
      {result && sun && moon ? (
        <div ref={ref} tabIndex={-1} className="grid gap-6 outline-none">
          <section aria-labelledby="c-h" className="rounded-2xl border border-accent bg-accent-soft p-5">
            <h2 id="c-h" className="font-display text-2xl font-semibold">Your relationship&apos;s chart</h2>
            <p className="mt-2 text-lg">
              <span aria-hidden="true" className="text-accent">{g(sun.sign)}</span> {sun.sign} Sun · {moon.sign} Moon
              {asc ? <> · {asc.sign} rising</> : null}
            </p>
            <p className="mt-2 text-[0.9375rem]">
              The composite Sun shows what the two of you build together; its Moon, what the relationship needs to feel safe.
              {asc ? " Its rising sign is how you come across as a pair." : " With both birth times we can add its rising sign."}
            </p>
            {result.moon_uncertain ? <p className="mt-2 text-sm">Without both birth times the composite Moon could be a few degrees off, so its sign may differ near a sign edge.</p> : null}
            <ShareCard kicker="Our composite chart" title={`${sun.sign} Sun`} lines={[`${moon.sign} Moon`, asc ? `${asc.sign} rising` : ""].filter(Boolean)}
              fileName="our-composite-chart" shareText="Our relationship's own birth chart. Make yours, free:" sharePath="/composite" />
          </section>
          <section aria-labelledby="pts-h">
            <h2 id="pts-h" className="font-display text-xl font-semibold">Composite planets</h2>
            <ul className="mt-3 divide-y divide-border rounded-2xl border border-border bg-surface">
              {result.points.map((x) => (
                <li key={x.name} className="flex justify-between gap-2 px-4 py-2.5">
                  <span><span aria-hidden="true" className="text-accent">{glyph(x.name)}</span> {x.name}</span>
                  <span className="tabular-nums">{x.display}</span>
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="ca-h">
            <h2 id="ca-h" className="font-display text-xl font-semibold">Aspects inside the composite</h2>
            <ul className="mt-3 divide-y divide-border rounded-2xl border border-border bg-surface">
              {result.aspects.map((x) => (
                <li key={`${x.a}${x.b}`} className="flex flex-wrap justify-between gap-2 px-4 py-2.5">
                  <span>{x.a} <span aria-hidden="true" className="text-accent">{ASPECT_GLYPHS[x.aspect]}</span> {x.aspect} {x.b}</span>
                  <span className="text-sm tabular-nums text-muted">orb {deg(x.orb)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-sm text-muted">Midpoint method: each point sits halfway between the two people&apos;s, on the shorter arc. For how your two charts touch each other, see <Link href="/synastry" className="underline">synastry</Link>.</p>
          </section>
        </div>
      ) : null}
    </div>
  );
}
