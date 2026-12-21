"use client";

import Link from "next/link";
import { useId, useState } from "react";

import { SIGN_FACTS, SIGN_GLYPHS, SIGNS } from "@/lib/chart";
import { ShareCard } from "@/components/ShareCard";
import { lifePath } from "@/lib/lifePath";
import { encodeResult } from "@/lib/sharedResult";

// Calculators that need only a birth date. The date goes to the engine in a POST body (never the URL) and is not
// stored; the life path number is worked out in the browser and never leaves it.

type Tool = "sun-sign" | "chinese-zodiac" | "life-path";
const field = "mt-1 block min-h-11 w-full rounded-xl border border-border bg-surface px-3 text-text";
const g = (sign: string) => SIGN_GLYPHS[SIGNS.indexOf(sign as (typeof SIGNS)[number])];

type SunSign = { sign: string; certain: boolean; time_known: boolean; sign_change: { from: string; to: string; local: string; local_time: string } | null };
type Chinese = { animal: string; element: string; yin_yang: string; gregorian_year: number; chinese_year_starts: string; next_new_year: string; before_new_year: boolean };

const longDate = (iso: string) =>
  new Intl.DateTimeFormat("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));
const clock = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

// An approved reading for a result ("life-path|7", "chinese|dragon"): its summary and a link to the full page.
export type ResultReading = { href: string; title: string; description: string };

function ReadingLink({ r }: { r?: ResultReading }) {
  if (!r) return null;
  return (
    <div className="mt-4 rounded-xl bg-surface p-4">
      <p className="text-[0.9375rem]">{r.description}</p>
      <Link href={r.href} className="mt-2 inline-flex min-h-11 items-center font-medium text-accent underline">{r.title}</Link>
    </div>
  );
}

export function DateTool({ tool, signLinks = {}, readings = {} }: { tool: Tool; signLinks?: Record<string, string>; readings?: Record<string, ResultReading> }) {
  const ids = { date: useId(), time: useId() };
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sun, setSun] = useState<SunSign | null>(null);
  const [chinese, setChinese] = useState<Chinese | null>(null);
  const [path, setPath] = useState<ReturnType<typeof lifePath>>(null);
  const tz = typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC";

  async function post<T>(endpoint: string, body: unknown): Promise<T | null> {
    const r = await fetch(`/api/engine/${endpoint}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = await r.json().catch(() => null);
    if (r.ok) return data as T;
    setError(r.status === 429 ? "That's a lot of requests in a short time. Please wait a minute." : data?.detail?.message ?? "Please check the date.");
    return null;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError("Please enter your birth date.");
    if (tool === "life-path") return setPath(lifePath(date));
    setBusy(true);
    try {
      if (tool === "sun-sign") setSun(await post<SunSign>("sun-sign", { date, time: time || null, timezone: tz }));
      else setChinese(await post<Chinese>("chinese-zodiac", { date }));
    } catch {
      setError("We couldn't reach the engine. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6">
      <form onSubmit={onSubmit} noValidate className="grid gap-5 rounded-2xl border border-border bg-surface p-5 sm:grid-cols-2">
        <div>
          <label htmlFor={ids.date} className="text-[0.9375rem] font-medium">Birth date</label>
          <input id={ids.date} type="date" required min={tool === "chinese-zodiac" ? "1901-01-01" : "1800-01-01"} max={tool === "chinese-zodiac" ? "2099-12-31" : "2399-12-31"} value={date} onChange={(e) => setDate(e.target.value)} className={field} />
        </div>
        {tool === "sun-sign" ? (
          <div>
            <label htmlFor={ids.time} className="text-[0.9375rem] font-medium">Birth time <span className="text-muted">(only matters on a cusp day)</span></label>
            <input id={ids.time} type="time" value={time} onChange={(e) => setTime(e.target.value)} className={field} />
          </div>
        ) : null}
        <div className="sm:col-span-2">
          <button type="submit" disabled={busy} className="min-h-11 rounded-full bg-accent px-6 font-medium text-accent-text hover:opacity-90 disabled:opacity-60">
            {busy ? "Working it out…" : tool === "sun-sign" ? "Find my sign" : tool === "chinese-zodiac" ? "Find my animal" : "Find my number"}
          </button>
          <p className="mt-2 text-sm text-muted">
            {tool === "life-path" ? "Worked out in your browser: your date never leaves this page." : "Your date is used for this answer only and is not stored."}{" "}
            <Link href="/privacy" className="underline">Privacy</Link>
          </p>
        </div>
        <div aria-live="polite" className="sm:col-span-2 empty:hidden">{error ? <p className="text-danger">{error}</p> : null}</div>
      </form>

      {tool === "sun-sign" && sun ? (
        <section aria-labelledby="res-h" className="rounded-2xl border border-accent bg-accent-soft p-5">
          <h2 id="res-h" className="text-[0.9375rem] font-medium text-muted">Your zodiac sign</h2>
          {sun.certain ? (
            <p className="mt-1 font-display text-4xl font-semibold"><span aria-hidden="true" className="text-accent">{g(sun.sign)} </span>{sun.sign}</p>
          ) : (
            <p className="mt-1 font-display text-3xl font-semibold">{sun.sign_change!.from} or {sun.sign_change!.to}</p>
          )}
          {sun.sign_change ? (
            <p className="mt-2 text-[0.9375rem]">
              You were born on a cusp day: the Sun moved from {sun.sign_change.from} into {sun.sign_change.to} at{" "}
              <strong>{clock(sun.sign_change.local_time)}</strong> {tz.replace(/_/g, " ")} time (your device&apos;s time zone) that day.{" "}
              {sun.time_known ? `At your birth time it was in ${sun.sign}.` : `Born before then, you're ${sun.sign_change.from}; after, ${sun.sign_change.to}. Add your birth time to be sure.`}
            </p>
          ) : null}
          {sun.certain ? (
            <p className="mt-2 text-[0.9375rem]">{SIGN_FACTS[sun.sign].element} sign · {SIGN_FACTS[sun.sign].modality} · ruled by {SIGN_FACTS[sun.sign].ruler}</p>
          ) : null}
          {sun.certain ? (
            <ul className="mt-3 flex flex-wrap gap-2">
              <li><Link href={`/horoscope/${sun.sign.toLowerCase()}`} className="inline-flex min-h-11 items-center rounded-full border border-border bg-surface px-4 font-medium">{sun.sign} horoscope today</Link></li>
              {signLinks[sun.sign] ? <li><Link href={signLinks[sun.sign]} className="inline-flex min-h-11 items-center rounded-full border border-border bg-surface px-4 font-medium">All about {sun.sign}</Link></li> : null}
            </ul>
          ) : null}
          {sun.sign_change ? <p className="mt-2 text-sm text-muted">Born in a different time zone? The <Link href="/birth-chart" className="underline">birth chart</Link> uses your birth place, so it settles a cusp birthday exactly.</p> : null}
          {sun.certain ? (
            <ShareCard kicker="My zodiac sign" title={sun.sign} glyph={g(sun.sign)} lines={[`${SIGN_FACTS[sun.sign].element} sign, ${SIGN_FACTS[sun.sign].modality.toLowerCase()}, ruled by ${SIGN_FACTS[sun.sign].ruler}`]}
              fileName="my-zodiac-sign" shareText={`My zodiac sign: ${sun.sign}. Find yours, free:`} sharePath={`/calculators/sun-sign#${encodeResult("sun", sun.sign)}`} button="Share my sign" />
          ) : null}
          <p className="mt-3 text-sm text-muted">Your Sun sign is one part of your chart. For your Moon and rising sign, try the <Link href="/birth-chart" className="underline">free birth chart</Link>.</p>
        </section>
      ) : null}

      {tool === "chinese-zodiac" && chinese ? (
        <section aria-labelledby="res-h" className="rounded-2xl border border-accent bg-accent-soft p-5">
          <h2 id="res-h" className="text-[0.9375rem] font-medium text-muted">Your Chinese zodiac sign</h2>
          <p className="mt-1 font-display text-4xl font-semibold">{chinese.element} {chinese.animal}</p>
          <p className="mt-2 text-[0.9375rem]">
            You were born in the Chinese year that began on <strong>{longDate(chinese.chinese_year_starts)}</strong> and ran to the day
            before {longDate(chinese.next_new_year)}: a {chinese.yin_yang} {chinese.element.toLowerCase()} year of the {chinese.animal}.
          </p>
          {chinese.before_new_year ? (
            <p className="mt-2 text-[0.9375rem]">
              Your birthday falls before Chinese New Year {Number(date.slice(0, 4))}, so your animal is the one for {chinese.gregorian_year}, not {Number(date.slice(0, 4))}. Many simple
              charts that go by the calendar year get this wrong.
            </p>
          ) : null}
          <ReadingLink r={readings[`chinese|${chinese.animal.toLowerCase()}`]} />
          <ShareCard kicker="My Chinese zodiac sign" title={`${chinese.element} ${chinese.animal}`} lines={[`A ${chinese.yin_yang} ${chinese.element.toLowerCase()} year of the ${chinese.animal}, from ${longDate(chinese.chinese_year_starts)}`]}
            fileName="my-chinese-zodiac" shareText={`My Chinese zodiac sign: ${chinese.element} ${chinese.animal}. Find yours, free:`}
            sharePath={`/calculators/chinese-zodiac#${encodeResult("chinese", `${chinese.element} ${chinese.animal}`)}`} button="Share my animal" />
          <p className="mt-3 text-sm text-muted">New Year dates follow the Chinese calendar rules, reckoned in China Standard Time, and are checked against published observatory dates. See the <Link href="/chinese-zodiac" className="underline">Chinese zodiac years table</Link>.</p>
        </section>
      ) : null}

      {tool === "life-path" && path ? (
        <section aria-labelledby="res-h" className="rounded-2xl border border-accent bg-accent-soft p-5">
          <h2 id="res-h" className="text-[0.9375rem] font-medium text-muted">Your life path number</h2>
          <p className="mt-1 font-display text-5xl font-semibold">{path.number}</p>
          {[11, 22, 33].includes(path.number) ? <p className="mt-1 text-[0.9375rem]">{path.number} is a master number, so numerologists don&apos;t reduce it further.</p> : null}
          <h3 className="mt-4 font-semibold">The working</h3>
          <ol className="mt-1 list-decimal pl-5 tabular-nums">
            {path.steps.map((s, i) => <li key={i}>{s}</li>)}
          </ol>
          <ReadingLink r={readings[`life-path|${path.number}`]} />
          <ShareCard kicker="My life path number" title={String(path.number)} lines={[[11, 22, 33].includes(path.number) ? "A master number" : "Worked out from my birth date"]}
            fileName="my-life-path-number" shareText={`My life path number is ${path.number}. Find yours, free:`}
            sharePath={`/calculators/life-path-number#${encodeResult("life-path", String(path.number))}`} button="Share my number" />
          <p className="mt-3 text-sm text-muted">
            We reduce the month, day and year separately, then add them, keeping 11, 22 and 33. Some numerologists add every
            digit in one line instead, which can give a different master number. Numerology is a lens for reflection, not a measurement.
          </p>
        </section>
      ) : null}
    </div>
  );
}
