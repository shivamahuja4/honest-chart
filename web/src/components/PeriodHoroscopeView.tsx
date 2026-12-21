import Link from "next/link";

import { HoroscopeTabs } from "@/components/HoroscopeTabs";
import { JsonLd } from "@/components/JsonLd";
import { SaveMySign } from "@/components/SaveMySign";
import { ShareButton } from "@/components/ShareButton";
import { SignSwitcher } from "@/components/SignSwitcher";
import { SIGN_FACTS, SIGN_GLYPHS, SIGNS } from "@/lib/chart";
import { type PeriodSignFacts, getHoroscopePeriod } from "@/lib/horoscope";
import { absoluteUrl } from "@/lib/site";
import { SKY_TZ, SKY_TZ_LABEL } from "@/lib/sky";

export type PeriodTab = "weekly" | "monthly" | "love";
const ord = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;
const when = (utc: string) =>
  `${new Intl.DateTimeFormat("en-US", { timeZone: SKY_TZ, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(utc))} ${SKY_TZ_LABEL}`;
const day = (iso: string, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { ...opts, timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));
// Love readings lean on Venus and Mars, and on the 5th (romance) and 7th (partners) houses.
const LOVE = new Set(["Venus", "Mars"]);
const LOVE_HOUSES = new Set([5, 7]);

function events(f: PeriodSignFacts, love: boolean) {
  const items: { utc: string; text: string }[] = [];
  for (const p of f.lunar_phases)
    if (!love || LOVE_HOUSES.has(p.house)) items.push({ utc: p.utc, text: `${p.phase[0].toUpperCase()}${p.phase.slice(1)} in ${p.sign}, your ${ord(p.house)} house` });
  for (const s of f.stations)
    if (!love || LOVE.has(s.body) || LOVE_HOUSES.has(s.house)) items.push({ utc: s.utc, text: `${s.body} turns ${s.direction} in ${s.sign}, your ${ord(s.house)} house` });
  for (const i of f.ingresses)
    if (!love || LOVE.has(i.body) || LOVE_HOUSES.has(i.house)) items.push({ utc: i.utc, text: `${i.body} ${i.retrograde ? "moves back into" : "enters"} ${i.sign}, your ${ord(i.house)} house` });
  for (const a of f.aspects)
    if (!love || LOVE.has(a.a) || LOVE.has(a.b)) items.push({ utc: a.utc, text: `${a.a} ${a.aspect} ${a.b}${a.involves_ruler ? " (touches your ruler)" : ""}` });
  return items.sort((x, y) => x.utc.localeCompare(y.utc));
}

export async function PeriodHoroscopeView({ sign, tab }: { sign: string; tab: PeriodTab }) {
  const kind = tab === "monthly" ? "monthly" : "weekly";
  const data = await getHoroscopePeriod(kind);
  const slug = sign.toLowerCase();
  const glyph = SIGN_GLYPHS[SIGNS.indexOf(sign as (typeof SIGNS)[number])];
  const title = tab === "weekly" ? `${sign} weekly horoscope` : tab === "monthly" ? `${sign} monthly horoscope` : `${sign} love horoscope this week`;
  const path = `/horoscope/${slug}/${tab}`;

  if (!data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="font-display text-3xl font-semibold">{title}</h1>
        <p className="mt-3 text-lg text-muted" role="status">The sky for this {kind === "weekly" ? "week" : "month"} is being calculated. Please check back in a minute.</p>
      </div>
    );
  }
  const f = data.facts.signs[sign];
  const entry = data.texts?.[sign];
  const reading = tab === "love" ? entry?.love : entry?.text;
  const range = kind === "weekly"
    ? `${day(data.facts.start, { month: "long", day: "numeric" })} to ${day(data.facts.end, { month: "long", day: "numeric", year: "numeric" })}`
    : day(data.facts.start, { month: "long", year: "numeric" });
  const list = events(f, tab === "love");

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <SignSwitcher current={sign} suffix={`/${tab}`} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Article", headline: `${title}: ${range}`, url: absoluteUrl(path),
        datePublished: data.facts.start, dateModified: data.facts.start }} />
      <p className="text-sm text-muted">{range}</p>
      <h1 className="mt-1 font-display text-3xl font-semibold leading-tight sm:text-4xl">
        <span aria-hidden="true" className="text-accent">{glyph} </span>{title}
      </h1>
      <p className="mt-2 text-sm text-muted">{SIGN_FACTS[sign].element} · {SIGN_FACTS[sign].modality} · ruled by {f.ruler}</p>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <HoroscopeTabs slug={slug} current={tab} />
        <SaveMySign sign={sign} />
        <ShareButton title={`${title}, ${range}`} path={path} />
      </div>

      {reading ? (
        <article className="mt-6">
          {reading.split(/\n\n+/).map((p, i) => <p key={i} className="mb-4 text-[1.125rem] leading-relaxed">{p}</p>)}
          <p className="text-sm text-muted">Written with AI help from the real sky and reviewed against our own calculations.</p>
        </article>
      ) : (
        <p className="mt-6 text-[1.0625rem] text-muted">The written reading for this {kind === "weekly" ? "week" : "month"} isn&apos;t ready yet. Here is the real sky it will come from.</p>
      )}

      <section aria-labelledby="facts-h" className="mt-8 rounded-2xl border border-border bg-surface p-5">
        <h2 id="facts-h" className="font-display text-xl font-semibold">
          {tab === "love" ? "The love sky this week" : `The sky this ${kind === "weekly" ? "week" : "month"}`}
        </h2>
        <ul className="mt-3 grid gap-2 text-[0.9375rem]">
          <li>Your ruler, {f.ruler}, starts {kind === "weekly" ? "the week" : "the month"} in {f.ruler_position_at_start.sign}, your {ord(f.ruler_position_at_start.house)} house{f.ruler_position_at_start.retrograde ? ", retrograde" : ""}.</li>
          {list.map((e) => <li key={`${e.utc}${e.text}`}><span className="text-muted">{when(e.utc)}:</span> {e.text}</li>)}
          {!list.length ? <li>{tab === "love" ? "No Venus or Mars event this week: a steady week for the heart." : "A quiet stretch: no sign changes, stations or exact aspects between the planets."}</li> : null}
        </ul>
        <p className="mt-3 text-sm text-muted">
          Houses counted from {sign} as your 1st house (solar houses). The Moon&apos;s daily moves are on the{" "}
          <Link href={`/horoscope/${slug}`} className="underline">daily horoscope</Link>. <Link href="/how-we-calculate" className="underline">How we calculate</Link>
        </p>
      </section>

      <p className="mt-8 text-[0.9375rem]">
        {tab === "love"
          ? <>Comparing two people? <Link href="/synastry" className="text-accent underline">Try a synastry chart</Link>, or see <Link href="/compatibility" className="text-accent underline">sign compatibility</Link>.</>
          : <>For the planets on your own chart, see <Link href="/transits" className="text-accent underline">your transits today</Link>.</>}
      </p>
    </div>
  );
}
