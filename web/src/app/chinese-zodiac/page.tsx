import Link from "next/link";

import { Breadcrumbs } from "@/components/Breadcrumbs";
import { DateTool } from "@/components/DateTool";
import { CHINESE_ANIMALS, getTexts } from "@/lib/evergreen";
import { pageMeta } from "@/lib/meta";
import { type ChineseYear, getChineseYears, getToday } from "@/lib/tools";

// The New Year the page leads with: the coming one from about four months before it starts, else the current year's.
// Read from the engine, so the title, description and answer move on by themselves.
const LEAD_DAYS = 120;
function featuredYear(years: ChineseYear[], today: string): ChineseYear | undefined {
  const lead = new Date(Date.parse(today) + LEAD_DAYS * 86_400_000).toISOString().slice(0, 10);
  return years.findLast((y) => y.starts <= lead);
}

export async function generateMetadata() {
  const [years, today] = await Promise.all([getChineseYears(), getToday()]);
  const y = years ? featuredYear(years, today) : undefined;
  return y
    ? pageMeta(
        "/chinese-zodiac",
        `Chinese New Year ${y.year} and Chinese zodiac years chart`,
        `Chinese New Year ${y.year} is on ${fmtLong(y.starts)} and starts the Year of the ${y.element} ${y.animal}. See every zodiac year from 1924 to 2031 and find your animal.`,
      )
    : pageMeta(
        "/chinese-zodiac",
        "Chinese zodiac years chart, with New Year dates",
        "Find your Chinese zodiac animal and element. Every year from 1924 to 2031 with the exact Chinese New Year date, so January and February birthdays get the right animal.",
      );
}

const fmtLong = (iso: string) => new Intl.DateTimeFormat("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));
const dayBefore = (iso: string) => new Date(Date.parse(iso) - 86_400_000).toISOString().slice(0, 10);
const fmt = (iso: string) => new Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));

export default async function ChineseZodiac() {
  const [all, today, texts] = await Promise.all([getChineseYears(), getToday(), getTexts("chinese-zodiac")]);
  if (!all) return <p className="mx-auto max-w-3xl px-4 py-10 text-lg text-muted" role="status">The Chinese zodiac table is being calculated. Please check back in a minute.</p>;
  const years = all;
  const table = years.filter((y) => y.year >= 1924 && y.year <= 2031);
  const now = years.find((y) => y.starts <= today && y.ends >= today);
  const next = now ? years.find((y) => y.year === now.year + 1) : undefined;
  const featured = featuredYear(years, today);
  const sameAnimal = featured ? table.filter((y) => y.animal === featured.animal).map((y) => y.year) : [];
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Breadcrumbs trail={[{ href: "/chinese-zodiac", label: "Chinese zodiac" }]} />
      <h1 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">Chinese zodiac: your animal and element</h1>
      <p className="mt-3 text-lg text-muted">
        The Chinese zodiac gives each year one of 12 animals and one of five elements, in a 60-year cycle. The year begins at
        Chinese New Year, on the new Moon between 21 January and 20 February, so the date matters if your birthday is early in the year.
      </p>
      {now ? (
        <p className="mt-4 rounded-2xl border border-accent bg-accent-soft p-4 text-lg">
          This is the year of the <strong>{now.element} {now.animal}</strong> ({fmt(now.starts)} to {fmt(now.ends)}).
          {next ? <> The year of the {next.element} {next.animal} begins on {fmt(next.starts)}.</> : null}
        </p>
      ) : null}

      {featured ? (
        <section aria-labelledby="new-year-h" className="mt-8">
          <h2 id="new-year-h" className="font-display text-2xl font-semibold">When is Chinese New Year {featured.year}?</h2>
          <p className="mt-3">
            Chinese New Year {featured.year}, also called Lunar New Year, {featured.starts > today ? "is" : "was"} on{" "}
            <strong>{fmtLong(featured.starts)}</strong>. New Year&apos;s Eve is the evening before, {fmtLong(dayBefore(featured.starts))}.
            It opens the Year of the {featured.element} {featured.animal}, which runs until {fmtLong(featured.ends)}.
          </p>
          <h3 className="mt-5 font-display text-xl font-semibold">What animal is {featured.year}?</h3>
          <p className="mt-2">
            {featured.year} is the Year of the{" "}
            {texts[featured.animal.toLowerCase()] ? (
              <Link href={`/chinese-zodiac/${featured.animal.toLowerCase()}`} className="text-accent underline">{featured.animal}</Link>
            ) : featured.animal}
            {featured.animal === "Goat" ? ", also translated as the Sheep or Ram" : ""}, with the element {featured.element} ({featured.yin_yang}).
            Its years are {sameAnimal.join(", ")}. If you were born in January or February, check the New Year date of your
            birth year first: a birthday before it belongs to the animal of the year before.
          </p>
        </section>
      ) : null}

      <section aria-labelledby="calc-h" className="mt-8">
        <h2 id="calc-h" className="font-display text-2xl font-semibold">Find your animal</h2>
        <div className="mt-4"><DateTool tool="chinese-zodiac" readings={Object.fromEntries(Object.entries(texts).map(([a, t]) => [`chinese|${a}`, { href: `/chinese-zodiac/${a}`, title: t.title, description: t.description }]))} /></div>
      </section>

      <section aria-labelledby="animals-h" className="mt-10">
        <h2 id="animals-h" className="font-display text-2xl font-semibold">The 12 animals and their years</h2>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {CHINESE_ANIMALS.map((a) => (
            <li key={a} className="rounded-xl border border-border bg-surface p-3">
              {texts[a.toLowerCase()] ? <Link href={`/chinese-zodiac/${a.toLowerCase()}`} className="font-semibold text-accent underline">{a}</Link> : <strong>{a}</strong>}: {table.filter((y) => y.animal === a).map((y) => y.year).join(", ")}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="years-h" className="mt-10">
        <h2 id="years-h" className="font-display text-2xl font-semibold">Chinese zodiac years, 1924 to 2031</h2>
        <div className="mt-3 overflow-x-auto rounded-2xl border border-border bg-surface">
          <table className="w-full text-[0.9375rem]">
            <thead><tr><th className="px-3 py-2 text-left text-muted">Year</th><th className="px-3 py-2 text-left text-muted">Animal</th><th className="px-3 py-2 text-left text-muted">From</th><th className="px-3 py-2 text-left text-muted">To</th></tr></thead>
            <tbody>
              {table.map((y) => (
                <tr key={y.year}>
                  <td className="border-t border-border px-3 py-2 tabular-nums">{y.year}</td>
                  <td className="border-t border-border px-3 py-2">{y.element} {y.animal} <span className="text-muted">({y.yin_yang})</span></td>
                  <td className="border-t border-border px-3 py-2 tabular-nums">{fmt(y.starts)}</td>
                  <td className="border-t border-border px-3 py-2 tabular-nums">{fmt(y.ends)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-sm text-muted">
          New Year dates are calculated from the Moon and Sun with the rules of the modern Chinese calendar (China Standard
          Time) and checked against published observatory dates. <Link href="/how-we-calculate" className="underline">How we calculate</Link>
        </p>
      </section>
    </div>
  );
}
