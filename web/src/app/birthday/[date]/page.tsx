import Link from "next/link";
import { notFound } from "next/navigation";

import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { ShareCard } from "@/components/ShareCard";
import { BIRTHDAYS, BIRTHSTONES, birthdayFor, birthdayFromSlug, birthdayYears, decanSign, summarize, type BirthdayYear } from "@/lib/birthdays";
import { SIGN_FACTS, SIGN_GLYPHS, SIGNS } from "@/lib/chart";
import { formatEt, getAlmanac, getTexts, signSlug } from "@/lib/evergreen";
import { pageMeta } from "@/lib/meta";
import { BIRTHDAY_DAYS_INDEXED } from "@/lib/pages";
import { absoluteUrl } from "@/lib/site";

// 366 fixed pages, one per calendar day, built once: the almanac they read never changes for an engine version.
export function generateStaticParams() {
  return BIRTHDAYS.map((b) => ({ date: b.slug }));
}

const ORDINAL = ["First", "Second", "Third"];
const glyph = (s: string) => SIGN_GLYPHS[SIGNS.indexOf(s as (typeof SIGNS)[number])];

export async function generateMetadata({ params }: PageProps<"/birthday/[date]">) {
  const b = birthdayFromSlug((await params).date);
  if (!b) return {};
  const s = summarize(birthdayYears(await getAlmanac(), b));
  const signs = s.signs.join(" or ");
  const meta = pageMeta(
    `/birthday/${b.slug}`,
    s.cusp ? `${b.label} zodiac sign: ${signs}?` : `${b.label} zodiac sign is ${s.mainSign}: birthday facts`,
    s.cusp
      ? `Born on ${b.label}? You're ${signs}, depending on the year and time. The exact minute the Sun changes sign in 2026, 2027 and 2028, your decan, element and birthstone.`
      : `Born on ${b.label}? Your zodiac sign is ${s.mainSign}. Your decan, element, modality, ruling planet, birthstone and the weekday your birthday falls on, worked out exactly.`,
    true,
  );
  // Live for visitors, out of Google's index for now: see BIRTHDAY_DAYS_INDEXED in src/lib/pages.ts.
  return BIRTHDAY_DAYS_INDEXED ? meta : { ...meta, robots: { index: false, follow: true } };
}

function YearRow({ y }: { y: BirthdayYear }) {
  if (!y.exists) return <li><strong>{y.year}</strong>: no February 29 this year.</li>;
  return (
    <li>
      <strong>{y.year}</strong> ({y.weekday}):{" "}
      {y.change
        ? <>the Sun leaves {y.change.from} and enters {y.change.to} at {formatEt(y.change.utc)}.</>
        : <>the Sun is in {y.sign} all day{y.degree !== undefined ? <>, at about {Math.floor(y.degree)}° {y.sign} at noon</> : null}.</>}
    </li>
  );
}

export default async function BirthdayPage({ params }: PageProps<"/birthday/[date]">) {
  const b = birthdayFromSlug((await params).date);
  if (!b) notFound();
  const [almanac, signTexts] = await Promise.all([getAlmanac(), getTexts("signs")]);
  const years = birthdayYears(almanac, b);
  const s = summarize(years);
  const facts = SIGN_FACTS[s.mainSign];
  const i = BIRTHDAYS.indexOf(b);
  const prev = BIRTHDAYS[(i + BIRTHDAYS.length - 1) % BIRTHDAYS.length];
  const next = BIRTHDAYS[(i + 1) % BIRTHDAYS.length];
  const nearby = BIRTHDAYS.filter((x) => x !== b && Math.abs(BIRTHDAYS.indexOf(x) - i) <= 3);
  const path = `/birthday/${b.slug}`;
  const signLink = (sign: string) =>
    signTexts[signSlug(sign)] ? <Link href={`/signs/${signSlug(sign)}`} className="text-accent underline">{sign}</Link> : <>{sign}</>;
  const mainText = signTexts[signSlug(s.mainSign)];
  const decanLabel = s.decans.map((d) => `${ORDINAL[d - 1]} (${decanSign(s.mainSign, d)})`).join(" or ");
  const born = b.month === 2 && b.day === 29 ? birthdayFor(2, 28) : null;
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Breadcrumbs trail={[{ href: "/birthday", label: "Birthdays" }, { href: path, label: b.label }]} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebPage", name: `${b.label} zodiac sign`, url: absoluteUrl(path) }} />
      <h1 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">{b.label} birthday: zodiac sign and facts</h1>
      <p className="mt-4 rounded-2xl border border-accent bg-accent-soft p-5 text-lg">
        <span aria-hidden="true" className="mr-2 text-accent">{s.signs.map(glyph).join(" ")}</span>
        {s.cusp ? (
          <>Born on {b.label}, you&apos;re <strong>{s.signs.join(" or ")}</strong>. The Sun changes sign on this day in some years, so it
            depends on your birth year and time: see the exact minute below.</>
        ) : (
          <>Born on {b.label}, your zodiac sign is <strong>{s.mainSign}</strong> in every year.</>
        )}
      </p>

      <section aria-labelledby="facts-h" className="mt-8">
        <h2 id="facts-h" className="font-display text-xl font-semibold">{s.mainSign} at a glance</h2>
        <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {[
            ["Sign", s.mainSign],
            ["Element", facts.element],
            ["Modality", facts.modality],
            ["Ruling planet", facts.ruler],
            ["Decan", decanLabel],
            ["Birthstone", BIRTHSTONES[b.month - 1]],
          ].map(([k, v]) => (
            <div key={k} className="rounded-2xl border border-border bg-surface p-3">
              <dt className="text-sm text-muted">{k}</dt>
              <dd className="font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        {mainText ? (
          <p className="mt-4 text-[0.9375rem]">{mainText.description} <Link href={`/signs/${signSlug(s.mainSign)}`} className="text-accent underline">Read about {s.mainSign}</Link>.</p>
        ) : null}
        <p className="mt-3 text-sm text-muted">
          A decan is a 10° third of a sign. Each is linked with one of the three signs of the same element, which adds its colour.
          {s.decans.length > 1 ? " This date sits near the line between two decans, so it depends on the year." : ""}
        </p>
      </section>

      <section aria-labelledby="years-h" className="mt-8">
        <h2 id="years-h" className="font-display text-xl font-semibold">The Sun on {b.label}, year by year</h2>
        <ul className="mt-3 grid gap-1.5">{years.map((y) => <YearRow key={y.year} y={y} />)}</ul>
        <p className="mt-2 text-sm text-muted">
          Times are US Eastern, to the minute, from the Swiss Ephemeris. Somewhere else in the world the date can differ.
          {s.cusp ? " If you were born on this day, your birth time decides your sign: our free calculator checks it for your exact year and place." : ""}
        </p>
      </section>

      <section aria-labelledby="more-h" className="mt-8 rounded-2xl border border-border bg-surface p-5">
        <h2 id="more-h" className="font-display text-xl font-semibold">More than a Sun sign</h2>
        <p className="mt-2 text-[0.9375rem]">
          {s.cusp ? `Your Sun sign on ${b.label} depends on your birth time` : `Everyone born on ${b.label} shares a Sun sign`}, but your Moon
          sign and rising sign depend on your birth year, time and place.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href="/calculators/sun-sign" className="inline-flex min-h-11 items-center rounded-full bg-accent px-5 font-medium text-accent-text hover:opacity-90">Check my exact sign</Link>
          <Link href="/calculators/big-three" className="inline-flex min-h-11 items-center rounded-full border border-border px-5 font-medium hover:bg-surface-2">Find my Big Three</Link>
          <Link href="/calculators/life-path-number" className="inline-flex min-h-11 items-center rounded-full border border-border px-5 font-medium hover:bg-surface-2">Life path number</Link>
        </div>
        <p className="mt-3 text-[0.9375rem]">
          Today for you: {s.signs.map((sign, k) => (
            <span key={sign}>{k ? " or " : ""}<Link href={`/horoscope/${signSlug(sign)}`} className="text-accent underline">{sign} horoscope</Link></span>
          ))}. Sign facts: {s.signs.map((sign, k) => <span key={sign}>{k ? ", " : ""}{signLink(sign)}</span>)}.
        </p>
        {born ? <p className="mt-3 text-[0.9375rem]">Leap-day birthdays: in other years many people celebrate on <Link href={`/birthday/${born.slug}`} className="text-accent underline">{born.label}</Link> or March 1.</p> : null}
      </section>

      <ShareCard
        kicker="My birthday sign"
        title={s.cusp ? s.signs.join(" / ") : s.mainSign}
        glyph={s.cusp ? undefined : glyph(s.mainSign)}
        lines={[`Born on ${b.label}`, `${facts.element} sign, ruled by ${facts.ruler.split(" (")[0]}`, `Birthstone: ${BIRTHSTONES[b.month - 1]}`]}
        fileName={`${b.slug}-birthday`}
        shareText={`${b.label} birthdays are ${s.signs.join(" or ")}.`}
        sharePath={path}
      />

      <nav aria-label="Nearby birthdays" className="mt-10 border-t border-border pt-6">
        <div className="flex justify-between gap-4 text-[0.9375rem]">
          <Link href={`/birthday/${prev.slug}`} className="text-accent underline">← {prev.label}</Link>
          <Link href="/birthday" className="text-accent underline">All birthdays</Link>
          <Link href={`/birthday/${next.slug}`} className="text-accent underline">{next.label} →</Link>
        </div>
        <p className="mt-4 text-sm text-muted">
          Nearby: {nearby.map((x, k) => <span key={x.slug}>{k ? ", " : ""}<Link href={`/birthday/${x.slug}`} className="underline">{x.label}</Link></span>)}
        </p>
      </nav>
    </div>
  );
}
