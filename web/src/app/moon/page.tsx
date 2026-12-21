import Link from "next/link";

import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { MoonCalendarView, MoonIcon } from "@/components/MoonPhase";
import { formatDegree, formatEt, getAlmanac } from "@/lib/evergreen";
import { pageMeta } from "@/lib/meta";
import { absoluteUrl } from "@/lib/site";
import { formatLongDate, formatTime } from "@/lib/sky";
import { MOON_MONTHS, getMoonCalendar, getToday, monthLabel, moonMonthSlug, nextLunations } from "@/lib/tools";

export const metadata = pageMeta(
  "/moon",
  "Moon phase today: % lit, Moon sign and next full Moon",
  "Today's Moon phase and how much of the Moon is lit, the sign it is in, and the exact date and time of the next new and full Moon. Calculated, not copied.",
);

export default async function MoonToday() {
  const today = await getToday();
  const [y, m] = today.split("-").map(Number);
  const inWindow = MOON_MONTHS.some((x) => x.year === y && x.month === m);
  if (!inWindow) {
    return <p className="mx-auto max-w-3xl px-4 py-10">The Moon pages cover 2026 to 2028.</p>;
  }
  const [cal, almanac] = await Promise.all([getMoonCalendar(y, m), getAlmanac()]);
  if (!cal) return <p className="mx-auto max-w-3xl px-4 py-10 text-lg text-muted" role="status">These Moon phases are being calculated. Please check back in a minute.</p>;
  const day = cal.days.find((d) => d.date === today)!;
  const { next, nextNew, nextFull } = nextLunations(almanac, new Date(`${today}T05:00:00Z`).toISOString());
  const phaseToday = cal.phases.find((p) => p.local.startsWith(today));
  const idx = MOON_MONTHS.findIndex((x) => x.year === y && x.month === m);
  const nextMonth = MOON_MONTHS[idx + 1];

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Breadcrumbs trail={[{ href: "/moon", label: "Moon phase today" }]} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebPage", name: `Moon phase today, ${formatLongDate(today)}`, url: absoluteUrl("/moon"), dateModified: today }} />
      <p className="text-sm text-muted">{formatLongDate(today)}</p>
      <h1 className="mt-1 font-display text-3xl font-semibold leading-tight sm:text-4xl">Moon phase today</h1>

      <section aria-labelledby="now-h" className="mt-6 flex flex-col items-center gap-5 rounded-2xl border border-border bg-surface p-6 sm:flex-row">
        <MoonIcon elongation={day.elongation} size={128} label={`${day.phase}, ${Math.round(day.illumination_pct)}% lit`} />
        <div>
          <h2 id="now-h" className="font-display text-2xl font-semibold capitalize">{phaseToday ? phaseToday.phase : day.phase}</h2>
          <p className="mt-1 text-lg">
            {Math.round(day.illumination_pct)}% lit at noon ET, {day.waxing ? "waxing (growing)" : "waning (shrinking)"}.
          </p>
          {phaseToday ? <p className="mt-1">The exact {phaseToday.phase} is at {formatTime(phaseToday)}, in {phaseToday.sign}.</p> : null}
          <p className="mt-1">
            The Moon is in <strong>{day.sign_at_noon}</strong> at noon
            {day.ingress ? <> and enters {day.ingress.sign} at {formatTime(day.ingress)}</> : null}.
          </p>
        </div>
      </section>

      <section aria-labelledby="next-h" className="mt-8">
        <h2 id="next-h" className="font-display text-xl font-semibold">Next new and full Moon</h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {[nextFull, nextNew].filter(Boolean).map((l) => (
            <li key={l!.utc} className="rounded-2xl border border-border bg-surface p-4">
              <p className="text-sm text-muted">{l!.phase === "full moon" ? "Next full Moon" : "Next new Moon"}</p>
              <p className="mt-1 text-lg font-semibold">{formatEt(l!.utc)}</p>
              <p className="text-muted">in {formatDegree(l!.degree)} {l!.sign}</p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[0.9375rem]">
          Coming up:{" "}
          {next.slice(2, 6).map((l, i) => (
            <span key={l.utc}>{i ? "; " : ""}{l.phase === "full moon" ? "full" : "new"} Moon {formatEt(l.utc)} in {l.sign}</span>
          ))}
          .
        </p>
      </section>

      <p className="mt-6 text-[0.9375rem]">Have a website? <Link href="/moon/widget" className="text-accent underline">Add this Moon to it, free</Link>.</p>

      <section aria-labelledby="cal-h" className="mt-10">
        <h2 id="cal-h" className="font-display text-xl font-semibold">Moon calendar, {monthLabel(y, m)}</h2>
        <div className="mt-3">
          <MoonCalendarView cal={cal} today={today} />
        </div>
        <p className="mt-4 flex flex-wrap gap-3">
          <Link href={`/moon/${moonMonthSlug(y, m)}`} className="text-accent underline">{monthLabel(y, m)} on its own page</Link>
          {nextMonth ? <Link href={`/moon/${nextMonth.slug}`} className="text-accent underline">{monthLabel(nextMonth.year, nextMonth.month)}</Link> : null}
          <Link href="/moon/calendar" className="text-accent underline">All months, 2026 to 2028</Link>
        </p>
      </section>

      <p className="mt-8 text-[0.9375rem]">
        Where are the planets today? <Link href="/today" className="text-accent underline">Today&apos;s sky</Link>. Is anything
        retrograde? <Link href="/retrograde" className="text-accent underline">Retrograde planets now</Link>. Want your own Moon
        sign? <Link href="/calculators/moon-sign" className="text-accent underline">Moon sign calculator</Link>.
      </p>
    </div>
  );
}
