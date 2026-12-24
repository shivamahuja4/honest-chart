"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { AdSlot } from "@/components/AdSlot";
import { type BirthValue, BirthInput } from "@/components/BirthInput";
import { ChartTables } from "@/components/ChartTables";
import { ChartWheel } from "@/components/ChartWheel";
import { ActiveList, ExactList, MoonToday, NoBirthTimeNote } from "@/components/TransitLists";
import { ASPECT_GLYPHS, SIGN_GLYPHS, SIGNS, bigThree, glyph } from "@/lib/chart";
import { postEngine } from "@/lib/enginePost";
import { type SavedChart, saveMyChart, useMyChart } from "@/lib/myChart";
import { type MyChartData, birthDate, byWeek, clock, highlights, longDate, shortDate, today } from "@/lib/transits";

// My chart: the visitor's saved chart, today's transits to it and the 30 days after today. The chart lives in this
// browser only (lib/myChart.ts); there is no account. If accounts come later, only where `saved` is read changes.

const pill = "inline-flex min-h-11 items-center rounded-full border border-border px-4 text-[0.9375rem] font-medium hover:bg-surface-2";
const g = (sign: string) => SIGN_GLYPHS[SIGNS.indexOf(sign as (typeof SIGNS)[number])];

export function MyChart({ links }: { links: Record<string, string> }) {
  const saved = useMyChart();
  // Storage blocked: the chart still works until the page is closed.
  const [visit, setVisit] = useState<SavedChart | null>(null);
  const [editing, setEditing] = useState(false);
  const [entered, setEntered] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [day, setDay] = useState<string | null>(null);

  // A tab left open overnight moves on to the new day when the visitor comes back to it. Next.js also keeps this page
  // alive (hidden) while the visitor reads another one and runs the effect again on return.
  useEffect(() => {
    const onShow = () => document.visibilityState === "visible" && setDay(today());
    queueMicrotask(onShow);
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, []);

  if (saved === undefined) return <p role="status" className="min-h-96 text-muted">Opening your chart…</p>;
  const mine = saved ?? visit;

  if (!mine || editing) {
    return (
      <BirthForm
        initial={mine}
        onCancel={mine ? () => setEditing(false) : undefined}
        onSave={(v) => {
          setVisit(saveMyChart(v) ? null : v);
          setEditing(false);
          setEntered(true);
        }}
      />
    );
  }

  const onDay = day ?? today(); // browser only: `saved` is undefined on the server
  return (
    <>
      {!saved ? (
        <p className="mb-6 rounded-2xl border border-border bg-surface p-4 text-[0.9375rem]">
          Your browser isn&apos;t letting us save your chart, so it will be gone when you close this page. Private mode or
          blocked storage is the usual reason.
        </p>
      ) : null}
      <MyDay key={`${JSON.stringify(mine.input)}|${onDay}|${attempt}`} mine={mine} day={onDay} links={links} focusWhenReady={entered}
        onRetry={() => setAttempt((n) => n + 1)} onEdit={() => setEditing(true)}
        onRemove={() => { saveMyChart(null); setVisit(null); setEntered(false); }} />
    </>
  );
}

function BirthForm({ initial, onSave, onCancel }: { initial: SavedChart | null; onSave: (v: SavedChart) => void; onCancel?: () => void }) {
  const [entry, setEntry] = useState<BirthValue>(null);
  const [error, setError] = useState("");
  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!entry) return setError("Please fill in your birth date, a time (or tick “Time not known”) and a place from the list.");
    onSave(entry);
  }
  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      {!initial ? (
        <ul className="grid gap-1 text-[0.9375rem]">
          <li><strong>Today:</strong> which planets touch your chart, and when.</li>
          <li><strong>The next 30 days:</strong> your key dates, with the Moons and house changes.</li>
          <li><strong>Your chart:</strong> the wheel and every placement, ready when you come back.</li>
        </ul>
      ) : null}
      <BirthInput legend="Your birth details" initial={initial} onChange={setEntry} />
      <div aria-live="polite" className="empty:hidden">{error ? <p className="text-danger">{error}</p> : null}</div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="min-h-11 rounded-full bg-accent px-6 font-medium text-accent-text hover:opacity-90">Save my chart on this device</button>
        {onCancel ? <button type="button" onClick={onCancel} className={pill}>Cancel</button> : null}
      </div>
      <p className="text-sm text-muted">
        No account needed. Your details stay in this browser and are not stored on our side, so clearing your browser removes
        them. <Link href="/privacy" className="underline">Privacy</Link>
      </p>
    </form>
  );
}

function MyDay({ mine, day, links, focusWhenReady, onRetry, onEdit, onRemove }: {
  mine: SavedChart; day: string; links: Record<string, string>; focusWhenReady: boolean;
  onRetry: () => void; onEdit: () => void; onRemove: () => void;
}) {
  const [result, setResult] = useState<{ data: MyChartData } | { error: string } | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (result) return; // back on this page the same day: nothing to ask again
    let live = true;
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    void postEngine<MyChartData>("my-chart", { birth: mine.input, date: day, timezone }, ["birth"]).then((r) => {
      if (!live) return;
      setResult(r);
      if (focusWhenReady) requestAnimationFrame(() => ref.current?.focus());
    });
    return () => {
      live = false;
    };
    // Mounted afresh (see `key`) whenever the chart, the day or the attempt changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const born = `Born ${birthDate(mine.input.date)}${mine.input.time ? `, ${clock(mine.input.time)}` : ", time not known"}${mine.place ? `, ${mine.place}` : ""}`;
  const manage = (
    <section aria-labelledby="saved-h" className="rounded-2xl border border-border bg-surface p-5">
      <h2 id="saved-h" className="font-display text-xl font-semibold">Your saved details</h2>
      <p className="mt-1 text-[0.9375rem]">{born}.</p>
      <p className="mt-1 text-sm text-muted">Kept in this browser only. Clearing your browser&apos;s data removes them, and so can a long gap between visits.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={onEdit} className={pill}>Change my details</button>
        <button type="button" onClick={onRemove} className="min-h-11 px-3 text-[0.9375rem] text-muted underline">Remove my chart from this device</button>
      </div>
    </section>
  );

  if (!result) return <p role="status" className="min-h-96 text-muted">Working out your day…</p>;
  if ("error" in result) {
    return (
      <div className="grid gap-6">
        <div role="alert">
          <p className="text-danger">{result.error}</p>
          <button type="button" onClick={onRetry} className={`${pill} mt-3`}>Try again</button>
        </div>
        {manage}
      </div>
    );
  }

  const { natal, today: now, ahead } = result.data;
  const b3 = bigThree(natal);
  const slug = b3.sun.toLowerCase();
  const key = highlights(ahead);
  const weeks = byWeek(ahead.start, ahead.exact);
  const zone = ahead.timezone.replace(/_/g, " ");

  return (
    <div ref={ref} tabIndex={-1} className="grid scroll-mt-32 gap-10 outline-none">
      <section aria-label="Your Big Three">
        <dl className="grid grid-cols-3 gap-2 sm:gap-3">
          {([["Sun", b3.sun], ["Moon", b3.moon ?? b3.moonOptions?.join(" or ")], ["Rising", b3.rising]] as const).map(([label, sign]) => (
            <div key={label} className="rounded-xl bg-surface-2 p-3">
              <dt className="text-sm text-muted">{label}</dt>
              <dd className="font-medium sm:font-display sm:text-lg sm:font-semibold">
                {sign && g(sign) ? <span aria-hidden="true" className="text-accent">{g(sign)} </span> : null}{sign ?? "Needs a time"}
              </dd>
            </div>
          ))}
        </dl>
        {!natal.time_known ? <NoBirthTimeNote /> : null}
      </section>

      <section aria-labelledby="today-h">
        <h2 id="today-h" className="font-display text-2xl font-semibold">Today for you</h2>
        <p className="text-muted">{longDate(now.date)}</p>
        <div className="mt-4 rounded-2xl border border-accent bg-accent-soft p-5">
          <h3 className="font-display text-lg font-semibold">The Moon in your chart</h3>
          <MoonToday day={now} />
        </div>
        <h3 className="mt-6 font-display text-lg font-semibold">Exact today</h3>
        {now.exact.length ? <ExactList exact={now.exact} /> : <p className="mt-2 text-muted">Nothing reaches an exact aspect to your chart today. A quiet day for your chart.</p>}
        <h3 className="mt-6 font-display text-lg font-semibold">In the background now</h3>
        {now.active.length ? <ActiveList active={now.active} /> : <p className="mt-2 text-muted">No planet is within 1° of an aspect to your chart today.</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/transits" className={pill}>Look at another day</Link>
          <Link href={`/horoscope/${slug}`} className={pill}>{b3.sun} horoscope today</Link>
          <Link href={`/horoscope/${slug}/weekly`} className={pill}>{b3.sun} this week</Link>
        </div>
      </section>

      <section aria-labelledby="ahead-h">
        <h2 id="ahead-h" className="font-display text-2xl font-semibold">Your next 30 days</h2>
        <p className="text-muted">{shortDate(ahead.start)} to {shortDate(ahead.end)}</p>
        {key.length ? (
          <ol className="mt-4 divide-y divide-border rounded-2xl border border-border bg-surface">
            {key.map((h) => (
              <li key={`${h.utc}-${h.text}`} className="flex gap-4 px-4 py-3">
                <time dateTime={h.utc} className="w-28 shrink-0 text-muted">{shortDate(h.local.slice(0, 10))}</time>
                <span>
                  <span className="font-medium"><span aria-hidden="true" className="text-accent">{glyph(h.icon)}</span> {h.text}</span>
                  {h.note ? <span className="block text-sm text-muted">{h.note}</span> : null}
                </span>
              </li>
            ))}
          </ol>
        ) : null}
        {weeks.length ? (
          <div className="mt-6">
            <h3 className="font-display text-lg font-semibold">Every exact date, week by week</h3>
            <div className="mt-3 divide-y divide-border rounded-2xl border border-border bg-surface">
              {weeks.map((w, i) => (
                <details key={w.from} open={i === 0} className="px-4">
                  <summary className="cursor-pointer py-3 font-medium">
                    Week of {shortDate(w.from)} <span className="font-normal text-muted">({w.events.length})</span>
                  </summary>
                  <ul className="grid gap-2 pb-4 text-[0.9375rem]">
                    {w.events.map((e) => (
                      <li key={`${e.utc}-${e.transit}-${e.natal}-${e.aspect}`} className="flex gap-4">
                        <time dateTime={e.utc} className="w-28 shrink-0 text-muted">
                          {shortDate(e.local.slice(0, 10))}
                          {natal.time_known ? <span className="block text-sm tabular-nums">{clock(e.local_time)}</span> : null}
                        </time>
                        <span>
                          <span aria-hidden="true" className="text-accent">{glyph(e.transit)}</span> {e.transit}{e.retrograde ? " (retrograde)" : ""}{" "}
                          <span aria-hidden="true" className="text-accent">{ASPECT_GLYPHS[e.aspect]}</span> {e.aspect} your {e.natal}
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
            </div>
          </div>
        ) : null}
        <p className="mt-2 text-sm text-muted">
          Dates{natal.time_known ? " and times" : ""} are in your device&apos;s time zone ({zone}).
          {natal.time_known ? "" : " Without a birth time they can be off by a day or two, and by longer for the slow planets."}{" "}
          The Moon&apos;s own contacts change every few hours, so they are listed for today only.
        </p>
      </section>

      <AdSlot placement="below-result" id="my-chart-below-ahead" />

      <section aria-labelledby="chart-h">
        <h2 id="chart-h" className="font-display text-2xl font-semibold">Your birth chart</h2>
        <div className="mt-4"><ChartWheel chart={natal} /></div>
        <details className="mt-4 rounded-2xl border border-border bg-surface p-4">
          <summary className="cursor-pointer font-medium text-accent">Placements, houses and aspects</summary>
          <div className="mt-4"><ChartTables chart={natal} links={links} /></div>
        </details>
      </section>

      {manage}
    </div>
  );
}
