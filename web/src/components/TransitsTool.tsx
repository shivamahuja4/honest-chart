"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { type BirthValue, BirthInput } from "@/components/BirthInput";
import { ShareCard } from "@/components/ShareCard";
import { ASPECT_GLYPHS, type Chart, SIGN_GLYPHS, SIGNS, glyph } from "@/lib/chart";
import { type SavedChart, saveMyChart, useMyChart } from "@/lib/myChart";

// Today's sky on your own chart. The day is the visitor's own calendar day, in their device's time zone, so the
// times are local to where they are now. Birth details go to the engine in a POST body and are not stored on the
// server; they stay on the device only if the visitor ticks "Remember on this device".

type Stamp = { utc: string; local: string; local_time: string };
type Exact = Stamp & { transit: string; natal: string; aspect: string; natal_sign: string };
type Active = { transit: string; natal: string; aspect: string; orb: number; applying: boolean; retrograde: boolean; natal_sign: string; transit_sign: string };
type Position = { name: string; sign: string; display: string; retrograde: boolean; natal_house: number | null };
type Transits = { date: string; timezone: string; time_known: boolean; natal: Chart; exact: Exact[]; active: Active[]; positions: Position[];
  moon: { sign_at_start: string; sign_at_end: string; house_at_start: number | null; house_at_end: number | null } };

const g = (sign: string) => SIGN_GLYPHS[SIGNS.indexOf(sign as (typeof SIGNS)[number])];
const ord = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;
const clock = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};
const today = () => new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const shift = (iso: string, days: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const longDate = (iso: string) => new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));
const deg = (orb: number) => `${Math.floor(orb)}°${String(Math.round((orb % 1) * 60)).padStart(2, "0")}′`;

export function TransitsTool() {
  const saved = useMyChart();
  const [entry, setEntry] = useState<BirthValue>(null);
  const [remember, setRemember] = useState(true);
  const [editing, setEditing] = useState(false);
  const [day, setDay] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState<Transits | null>(null);
  const [who, setWho] = useState<SavedChart | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const tz = typeof window === "undefined" ? "UTC" : Intl.DateTimeFormat().resolvedOptions().timeZone;

  const run = useCallback(async (person: SavedChart, onDay: string, focus = false) => {
    setBusy(true);
    setError("");
    try {
      const post = (input: SavedChart["input"]) => fetch("/api/engine/transits", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ birth: input, date: onDay, timezone: tz }) });
      let r = await post(person.input);
      // A clock-change hour that happens twice: use the earlier one, as the birth chart does by default.
      if (r.status === 409) {
        person = { ...person, input: { ...person.input, ambiguous: "earlier" } };
        r = await post(person.input);
      }
      const body = await r.json().catch(() => null);
      if (r.ok) {
        setData(body);
        setWho(person);
        setDay(onDay);
        if (focus) requestAnimationFrame(() => resultRef.current?.focus());
      } else if (r.status === 429) setError("That's a lot of requests in a short time. Please wait a minute and try again.");
      else setError(body?.detail?.message ?? "Please check your birth details.");
    } catch {
      setError("We couldn't reach the chart engine. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }, [tz]);

  // A remembered chart: show today straight away.
  useEffect(() => {
    if (saved && !who && !busy) queueMicrotask(() => void run(saved, today()));
  }, [saved, who, busy, run]);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!entry) return setError("Please fill in your birth date, a time (or tick “Time not known”) and a place from the list.");
    if (remember) saveMyChart(entry);
    setEditing(false);
    void run(entry, today(), true);
  }

  const showForm = saved === null || editing || (saved === undefined && !who);
  const top = data ? [...data.exact.filter((e) => e.transit !== "Moon").map((e) => `${e.transit} ${e.aspect} my ${e.natal}`),
    ...data.active.slice(0, 3).map((x) => `${x.transit} ${x.aspect} my ${x.natal}`)].slice(0, 3) : [];

  return (
    <div className="grid gap-8">
      {saved && !editing ? (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-surface p-4 text-[0.9375rem]">
          <span>Showing the chart remembered on this device: born {saved.input.date}{saved.place ? `, ${saved.place}` : ""}.</span>
          <button type="button" onClick={() => setEditing(true)} className="min-h-11 rounded-full border border-border px-4 font-medium hover:bg-surface-2">Change</button>
          <button type="button" onClick={() => { saveMyChart(null); setData(null); setWho(null); }} className="min-h-11 rounded-full px-4 text-muted underline">Forget my details</button>
        </div>
      ) : null}

      {showForm ? (
        <form onSubmit={onSubmit} noValidate className="grid gap-4">
          <BirthInput legend="Your birth details" initial={saved ?? undefined} onChange={setEntry} />
          <label className="flex min-h-11 items-center gap-2 text-[0.9375rem]">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-5 accent-[var(--accent)]" />
            Remember on this device, so this page opens on my day next time
          </label>
          <div>
            <button type="submit" disabled={busy} className="min-h-11 rounded-full bg-accent px-6 font-medium text-accent-text hover:opacity-90 disabled:opacity-60">
              {busy ? "Working it out…" : "Show my transits today"}
            </button>
            <p className="mt-2 text-sm text-muted">Remembered details stay in this browser only. <Link href="/privacy" className="underline">Privacy</Link></p>
          </div>
        </form>
      ) : null}
      <div aria-live="polite">{error ? <p className="text-danger">{error}</p> : busy && !showForm ? <p role="status" className="text-muted">Working out your day…</p> : null}</div>

      {data && who ? (
        <div ref={resultRef} tabIndex={-1} className="grid gap-8 outline-none">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-semibold">{longDate(data.date)}</h2>
            <div className="flex gap-2">
              <button type="button" disabled={busy} onClick={() => run(who, shift(day, -1))} className="min-h-11 rounded-full border border-border px-4 font-medium hover:bg-surface-2">← Previous day</button>
              {day !== today() ? <button type="button" disabled={busy} onClick={() => run(who, today())} className="min-h-11 rounded-full border border-border px-4 font-medium hover:bg-surface-2">Today</button> : null}
              <button type="button" disabled={busy} onClick={() => run(who, shift(day, 1))} className="min-h-11 rounded-full border border-border px-4 font-medium hover:bg-surface-2">Next day →</button>
            </div>
          </div>

          <section aria-labelledby="moon-h" className="rounded-2xl border border-accent bg-accent-soft p-5">
            <h3 id="moon-h" className="font-display text-xl font-semibold">The Moon in your chart</h3>
            <p className="mt-1 text-[1.0625rem]">
              The Moon is in <strong><span aria-hidden="true" className="text-accent">{g(data.moon.sign_at_start)} </span>{data.moon.sign_at_start}</strong>
              {data.moon.house_at_start ? <>, your {ord(data.moon.house_at_start)} house</> : null}
              {data.moon.sign_at_end !== data.moon.sign_at_start ? <>, then moves into <strong>{data.moon.sign_at_end}</strong>{data.moon.house_at_end ? <>, your {ord(data.moon.house_at_end)} house</> : null}</> : null}.
            </p>
            {!data.time_known ? <p className="mt-1 text-sm text-muted">Add your birth time to see which of your houses each planet is passing through.</p> : null}
            <ShareCard kicker="My sky today" title={longDate(data.date).split(",").slice(0, 2).join(",")} lines={top.length ? top : [`Moon in ${data.moon.sign_at_start}`]}
              fileName="my-transits-today" shareText="Today's sky on my own birth chart. See yours, free:" sharePath="/transits" button="Share my day" />
          </section>

          <section aria-labelledby="exact-h">
            <h3 id="exact-h" className="font-display text-xl font-semibold">Exact today</h3>
            {data.exact.length ? (
              <ol className="mt-3 divide-y divide-border rounded-2xl border border-border bg-surface">
                {data.exact.map((e) => (
                  <li key={`${e.utc}-${e.transit}-${e.natal}-${e.aspect}`} className="flex gap-4 px-4 py-3">
                    <time dateTime={e.utc} className="w-20 shrink-0 tabular-nums text-muted">{clock(e.local_time)}</time>
                    <span>
                      <span aria-hidden="true" className="text-accent">{glyph(e.transit)}</span> {e.transit}{" "}
                      <span aria-hidden="true" className="text-accent">{ASPECT_GLYPHS[e.aspect]}</span> {e.aspect} your{" "}
                      <span aria-hidden="true" className="text-accent">{glyph(e.natal)}</span> {e.natal} in {e.natal_sign}
                    </span>
                  </li>
                ))}
              </ol>
            ) : <p className="mt-2 text-muted">Nothing reaches an exact aspect to your chart today.</p>}
            <p className="mt-2 text-sm text-muted">Times are in your device&apos;s time zone ({data.timezone.replace(/_/g, " ")}), at the moment each aspect is exact.</p>
          </section>

          <section aria-labelledby="active-h">
            <h3 id="active-h" className="font-display text-xl font-semibold">In effect now (within 1°)</h3>
            {data.active.length ? (
              <ul className="mt-3 divide-y divide-border rounded-2xl border border-border bg-surface">
                {data.active.map((x) => (
                  <li key={`${x.transit}-${x.natal}-${x.aspect}`} className="flex flex-wrap items-baseline justify-between gap-x-4 px-4 py-3">
                    <span>
                      <span aria-hidden="true" className="text-accent">{glyph(x.transit)}</span> {x.transit}{x.retrograde ? " (retrograde)" : ""} in {x.transit_sign}{" "}
                      <span aria-hidden="true" className="text-accent">{ASPECT_GLYPHS[x.aspect]}</span> {x.aspect} your {x.natal} in {x.natal_sign}
                    </span>
                    <span className="text-sm tabular-nums text-muted">orb {deg(x.orb)}, {x.applying ? "building" : "fading"}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-2 text-muted">No slow transit is within 1° of your chart today.</p>}
          </section>

          <section aria-labelledby="pos-h">
            <h3 id="pos-h" className="font-display text-xl font-semibold">Where the planets are{data.time_known ? " in your houses" : ""}</h3>
            <div className="mt-3 overflow-x-auto rounded-2xl border border-border bg-surface">
              <table className="w-full text-[0.9375rem]">
                <thead><tr><th className="px-3 py-2 text-left text-muted">Planet</th><th className="px-3 py-2 text-left text-muted">At noon</th>{data.time_known ? <th className="px-3 py-2 text-left text-muted">Your house</th> : null}</tr></thead>
                <tbody>
                  {data.positions.map((p) => (
                    <tr key={p.name}>
                      <td className="border-t border-border px-3 py-2"><span aria-hidden="true" className="inline-block w-6 text-accent">{glyph(p.name)}</span>{p.name}</td>
                      <td className="border-t border-border px-3 py-2 tabular-nums">{p.display}{p.retrograde ? <span className="ml-1 text-muted">retrograde</span> : null}</td>
                      {data.time_known ? <td className="border-t border-border px-3 py-2">{p.natal_house ? ord(p.natal_house) : ""}</td> : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
