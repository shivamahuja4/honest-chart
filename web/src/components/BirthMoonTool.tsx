"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import { type BirthValue, BirthInput } from "@/components/BirthInput";
import { ShareCard } from "@/components/ShareCard";
import { postEngine } from "@/lib/enginePost";

// The Moon phase on your birthday: phase name, how much of the Moon was lit, and the new and full Moons either side.
type Stamp = { utc: string; local: string; local_time: string; sign: string };
type BirthMoon = { phase: string; illumination_pct: number; waxing: boolean; moon_sign: string; time_known: boolean; phase_uncertain: boolean;
  elongation: number; previous_new_moon: Stamp; previous_full_moon: Stamp; next_new_moon: Stamp; next_full_moon: Stamp };

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const fmt = (s: Stamp) => new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeStyle: "short", timeZone: "UTC" })
  .format(new Date(`${s.local.slice(0, 19)}Z`));

// A simple drawing of the lit part, from the Sun-Moon angle: the terminator is an ellipse whose width follows cos(angle).
function MoonDrawing({ elongation }: { elongation: number }) {
  const r = 60;
  const k = Math.cos((elongation * Math.PI) / 180);
  const waxing = elongation < 180;
  const rx = Math.abs(k) * r;
  const sweepOuter = waxing ? 1 : 0;
  const sweepInner = k > 0 ? (waxing ? 0 : 1) : (waxing ? 1 : 0);
  const d = `M 70 ${70 - r} A ${r} ${r} 0 0 ${sweepOuter} 70 ${70 + r} A ${rx} ${r} 0 0 ${sweepInner} 70 ${70 - r} Z`;
  return (
    <svg viewBox="0 0 140 140" className="size-36" role="img" aria-label={`Moon ${Math.round((1 - k) * 50)}% lit, ${waxing ? "waxing" : "waning"}`}>
      <circle cx="70" cy="70" r={r} fill="#2c2440" />
      <path d={d} fill="#f1ecf7" />
    </svg>
  );
}

export function BirthMoonTool() {
  const [birth, setBirth] = useState<BirthValue>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<BirthMoon | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!birth) return setError("Please fill in your birth date, a time (or tick “Time not known”) and a place from the list.");
    setBusy(true);
    setError("");
    const r = await postEngine<BirthMoon>("birth-moon", { ...birth.input }, ["."]);
    setBusy(false);
    if ("error" in r) return setError(r.error);
    setResult(r.data);
    requestAnimationFrame(() => ref.current?.focus());
  }

  return (
    <div className="grid gap-8">
      <form onSubmit={onSubmit} noValidate className="grid gap-4">
        <BirthInput legend="Your birth details" onChange={setBirth} />
        <div>
          <button type="submit" disabled={busy} className="min-h-11 rounded-full bg-accent px-6 font-medium text-accent-text hover:opacity-90 disabled:opacity-60">
            {busy ? "Looking up the Moon…" : "Find my Moon phase"}
          </button>
          <p className="mt-2 text-sm text-muted">Nothing you type is stored.</p>
          <div aria-live="polite">{error ? <p className="mt-2 text-danger">{error}</p> : null}</div>
        </div>
      </form>
      {result ? (
        <section ref={ref} tabIndex={-1} aria-labelledby="bm-h" className="rounded-2xl border border-accent bg-accent-soft p-5 outline-none">
          <div className="flex flex-wrap items-center gap-5">
            <MoonDrawing elongation={result.elongation} />
            <div>
              <h2 id="bm-h" className="font-display text-2xl font-semibold">You were born under a {result.phase}</h2>
              <p className="mt-1 text-[0.9375rem]">{result.illumination_pct}% lit, {result.waxing ? "waxing (growing)" : "waning (shrinking)"}, in {result.moon_sign}.</p>
            </div>
          </div>
          {result.phase_uncertain ? <p className="mt-3 text-sm">Without a birth time this is the Moon at noon. You were born close to a change of phase, so your time could make it the next or previous phase.</p> : null}
          <ul className="mt-4 grid gap-1 text-[0.9375rem]">
            <li>New Moon before you were born: {fmt(result.previous_new_moon)}, in {result.previous_new_moon.sign}</li>
            <li>Full Moon before you were born: {fmt(result.previous_full_moon)}, in {result.previous_full_moon.sign}</li>
            <li>Next new Moon: {fmt(result.next_new_moon)}, in {result.next_new_moon.sign}</li>
            <li>Next full Moon: {fmt(result.next_full_moon)}, in {result.next_full_moon.sign}</li>
          </ul>
          <p className="mt-2 text-sm text-muted">Times in your birthplace&apos;s local time.</p>
          <ShareCard kicker="I was born under a" title={cap(result.phase)} lines={[`${result.illumination_pct}% lit, in ${result.moon_sign}`]}
            fileName="my-birth-moon" shareText={`I was born under a ${result.phase}. Find yours, free:`} sharePath="/calculators/birth-moon-phase" />
          <p className="mt-4 text-[0.9375rem]">See tonight&apos;s Moon on <Link href="/moon" className="text-accent underline">Moon phase today</Link>, or your <Link href="/calculators/moon-sign" className="text-accent underline">Moon sign</Link>.</p>
        </section>
      ) : null}
    </div>
  );
}
