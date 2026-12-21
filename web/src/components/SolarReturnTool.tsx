"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import { type BirthValue, BirthInput } from "@/components/BirthInput";
import { ShareCard } from "@/components/ShareCard";
import { type Chart, SIGN_GLYPHS, SIGNS, bigThree, glyph } from "@/lib/chart";
import { postEngine } from "@/lib/enginePost";

// Your solar return: the exact moment the Sun comes back to its birth degree each year, and the chart for that
// moment. The year ahead is read from the return chart's rising sign, Moon and where the Sun lands by house.
type SolarReturn = { year: number; moment: { utc: string; local: string; local_time: string }; chart: Chart; natal: Chart };
const ord = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;
const g = (sign: string) => SIGN_GLYPHS[SIGNS.indexOf(sign as (typeof SIGNS)[number])];
const field = "mt-1 block min-h-11 w-full rounded-xl border border-border bg-surface px-3 text-text";
const SHOWN = ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto", "North Node", "Chiron"];

export function SolarReturnTool({ thisYear }: { thisYear: number }) {
  const [birth, setBirth] = useState<BirthValue>(null);
  const [year, setYear] = useState(String(thisYear));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<SolarReturn | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!birth) return setError("Please fill in your birth date, a time (or tick “Time not known”) and a place from the list.");
    const y = Number(year);
    if (!Number.isInteger(y) || y < 1900 || y > 2100) return setError("Pick a year from 1900 to 2100.");
    setBusy(true);
    setError("");
    const r = await postEngine<SolarReturn>("solar-return", { birth: birth.input, year: y }, ["birth"]);
    setBusy(false);
    if ("error" in r) return setError(r.error);
    setResult(r.data);
    requestAnimationFrame(() => ref.current?.focus());
  }

  const b3 = result ? bigThree(result.chart) : null;
  const sun = result?.chart.bodies.find((b) => b.name === "Sun");
  const when = result ? new Intl.DateTimeFormat("en-US", { dateStyle: "full", timeStyle: "short", timeZone: "UTC" }).format(new Date(`${result.moment.local.slice(0, 19)}Z`)) : "";

  return (
    <div className="grid gap-8">
      <form onSubmit={onSubmit} noValidate className="grid gap-4">
        <BirthInput legend="Your birth details" onChange={setBirth} />
        <label className="max-w-48 text-[0.9375rem] font-medium">Year of the return
          <input type="number" inputMode="numeric" min={1900} max={2100} value={year} onChange={(e) => setYear(e.target.value)} className={field} />
        </label>
        <div>
          <button type="submit" disabled={busy} className="min-h-11 rounded-full bg-accent px-6 font-medium text-accent-text hover:opacity-90 disabled:opacity-60">
            {busy ? "Working it out…" : "Find my solar return"}
          </button>
          <p className="mt-2 text-sm text-muted">Cast for your birthplace. Nothing you type is stored.</p>
          <div aria-live="polite">{error ? <p className="mt-2 text-danger">{error}</p> : null}</div>
        </div>
      </form>
      {result && b3 && sun ? (
        <div ref={ref} tabIndex={-1} className="grid gap-6 outline-none">
          <section aria-labelledby="sr-h" className="rounded-2xl border border-accent bg-accent-soft p-5">
            <h2 id="sr-h" className="font-display text-2xl font-semibold">Your {result.year} solar return</h2>
            <p className="mt-2 text-lg">The Sun returns to {sun.display} on <strong>{when}</strong> (birthplace time).</p>
            {result.natal.time_known ? (
              <p className="mt-2 text-[0.9375rem]">
                For the year ahead: <span aria-hidden="true" className="text-accent">{g(b3.rising!)}</span> {b3.rising} rising, Moon in {b3.moon},
                and the Sun in your {ord(sun.house!)} house of the return chart.
              </p>
            ) : (
              <p className="mt-2 text-[0.9375rem]">Without a birth time your Sun&apos;s degree is known only to within about half a degree, so this moment could be up to 12 hours either way, and the return chart&apos;s rising sign and houses can&apos;t be found. Add your birth time for the full chart.</p>
            )}
            <ShareCard kicker={`My ${result.year} solar return`} title={result.natal.time_known ? `${b3.rising} rising` : `${result.year} return`}
              lines={[`Sun back home on ${when.split(" at ")[0]}`, result.natal.time_known ? `Sun in the ${ord(sun.house!)} house` : ""].filter(Boolean)}
              fileName={`my-solar-return-${result.year}`} shareText="My solar return chart for the year ahead. Find yours, free:" sharePath="/calculators/solar-return" />
          </section>
          <section aria-labelledby="pl-h">
            <h2 id="pl-h" className="font-display text-xl font-semibold">Planets in your return chart</h2>
            <ul className="mt-3 divide-y divide-border rounded-2xl border border-border bg-surface">
              {result.chart.bodies.filter((b) => SHOWN.includes(b.name)).map((b) => (
                <li key={b.name} className="flex flex-wrap justify-between gap-2 px-4 py-2.5">
                  <span><span aria-hidden="true" className="text-accent">{glyph(b.name)}</span> {b.name}</span>
                  <span className="tabular-nums">{b.display}{b.retrograde ? " ℞" : ""}{b.house && result.natal.time_known ? `, ${ord(b.house)} house` : ""}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-sm text-muted">Placidus houses, true node, tropical zodiac. <Link href="/how-we-calculate" className="underline">How we calculate</Link></p>
          </section>
        </div>
      ) : null}
    </div>
  );
}
