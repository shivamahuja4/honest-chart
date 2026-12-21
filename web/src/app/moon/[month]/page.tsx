import Link from "next/link";
import { notFound } from "next/navigation";

import { Breadcrumbs } from "@/components/Breadcrumbs";
import { MoonCalendarView } from "@/components/MoonPhase";
import { pageMeta } from "@/lib/meta";
import { formatTime } from "@/lib/sky";
import { MOON_MONTHS, getMoonCalendar, monthLabel, moonMonthFromSlug } from "@/lib/tools";

// 36 fixed pages: every month of 2026 to 2028.
export function generateStaticParams() {
  return MOON_MONTHS.map((m) => ({ month: m.slug }));
}

export async function generateMetadata({ params }: PageProps<"/moon/[month]">) {
  const m = moonMonthFromSlug((await params).month);
  if (!m) return {};
  const label = monthLabel(m.year, m.month);
  return pageMeta(
    `/moon/${m.slug}`,
    `Moon calendar ${label}: phases, full Moon and new Moon`,
    `Every day of ${label}: the Moon's phase, how much is lit and its sign, with the exact time of the new Moon, full Moon and quarters in US Eastern time.`,
  );
}

const LABEL: Record<string, string> = { "new moon": "New Moon", "first quarter": "First quarter", "full moon": "Full Moon", "last quarter": "Last quarter" };

export default async function MoonMonth({ params }: PageProps<"/moon/[month]">) {
  const m = moonMonthFromSlug((await params).month);
  if (!m) notFound();
  const cal = await getMoonCalendar(m.year, m.month);
  if (!cal) return <p className="mx-auto max-w-3xl px-4 py-10 text-lg text-muted" role="status">These Moon phases are being calculated. Please check back in a minute.</p>;
  const label = monthLabel(m.year, m.month);
  const i = MOON_MONTHS.indexOf(m);
  const prev = MOON_MONTHS[i - 1];
  const next = MOON_MONTHS[i + 1];
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Breadcrumbs trail={[{ href: "/moon", label: "Moon phase today" }, { href: "/moon/calendar", label: "Moon calendar" }, { href: `/moon/${m.slug}`, label }]} />
      <h1 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">Moon calendar, {label}</h1>
      <p className="mt-3 text-lg text-muted">The Moon&apos;s phase and sign for every day of {label}, worked out with the Swiss Ephemeris.</p>

      <section aria-labelledby="phases-h" className="mt-6 rounded-2xl border border-border bg-surface p-5">
        <h2 id="phases-h" className="font-display text-xl font-semibold">Main phases</h2>
        <ul className="mt-2 grid gap-1">
          {cal.phases.map((p) => (
            <li key={p.utc}>
              <strong>{LABEL[p.phase]}</strong>: {new Date(`${p.local.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" })}, {formatTime(p)}, in {p.sign}
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-8">
        <MoonCalendarView cal={cal} />
      </div>

      <nav aria-label="Other months" className="mt-8 flex flex-wrap justify-between gap-3">
        {prev ? <Link href={`/moon/${prev.slug}`} className="text-accent underline">← {monthLabel(prev.year, prev.month)}</Link> : <span />}
        {next ? <Link href={`/moon/${next.slug}`} className="text-accent underline">{monthLabel(next.year, next.month)} →</Link> : <span />}
      </nav>
      <p className="mt-6 text-[0.9375rem]">
        <Link href="/moon" className="text-accent underline">Moon phase today</Link> ·{" "}
        <Link href="/events" className="text-accent underline">Full Moons and eclipses explained</Link>
      </p>
    </div>
  );
}
