import Link from "next/link";

import { Breadcrumbs } from "@/components/Breadcrumbs";
import { formatEt, getAlmanac } from "@/lib/evergreen";
import { pageMeta } from "@/lib/meta";
import { MOON_MONTHS, MOON_YEARS, monthLabel, moonMonthSlug } from "@/lib/tools";

export const metadata = pageMeta(
  "/moon/calendar",
  "Full Moon calendar 2026 to 2028: every new and full Moon",
  "Every new Moon and full Moon from 2026 to 2028 with its exact date, time (US Eastern) and sign, and a day-by-day Moon calendar for each month.",
);

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default async function MoonCalendarHub() {
  const almanac = await getAlmanac();
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Breadcrumbs trail={[{ href: "/moon", label: "Moon phase today" }, { href: "/moon/calendar", label: "Moon calendar" }]} />
      <h1 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">Full Moon and new Moon calendar, 2026 to 2028</h1>
      <p className="mt-3 text-lg text-muted">Exact times in US Eastern time, from the Swiss Ephemeris, checked against NASA&apos;s DE421 to within seconds.</p>
      {MOON_YEARS.map((y) => (
        <section key={y} aria-labelledby={`y${y}`} className="mt-8">
          <h2 id={`y${y}`} className="font-display text-2xl font-semibold">{y}</h2>
          <p className="mt-2 flex flex-wrap gap-2">
            {MOON_MONTHS.filter((m) => m.year === y).map((m) => (
              <Link key={m.slug} href={`/moon/${m.slug}`} className="inline-flex min-h-11 items-center rounded-full border border-border px-3 text-[0.9375rem] hover:bg-surface-2" aria-label={`Moon calendar ${monthLabel(m.year, m.month)}`}>
                {MONTH_SHORT[m.month - 1]}
              </Link>
            ))}
          </p>
          <div className="mt-3 overflow-x-auto rounded-2xl border border-border bg-surface">
            <table className="w-full text-[0.9375rem]">
              <thead><tr><th className="px-3 py-2 text-left text-muted">Phase</th><th className="px-3 py-2 text-left text-muted">Exact (ET)</th><th className="px-3 py-2 text-left text-muted">Sign</th></tr></thead>
              <tbody>
                {almanac.lunations.filter((l) => formatEt(l.utc).includes(`, ${y},`) || formatEt(l.utc).includes(`, ${y} `)).map((l) => (
                  <tr key={l.utc}>
                    <td className="border-t border-border px-3 py-2">{l.phase === "full moon" ? "Full Moon" : "New Moon"}</td>
                    <td className="border-t border-border px-3 py-2 tabular-nums">{formatEt(l.utc)}</td>
                    <td className="border-t border-border px-3 py-2">{l.sign}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
      <p className="mt-8"><Link href={`/moon/${moonMonthSlug(2027, 1)}`} className="text-accent underline">Start with January 2027</Link></p>
    </div>
  );
}
