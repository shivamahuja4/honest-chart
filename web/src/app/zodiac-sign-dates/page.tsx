import Link from "next/link";

import { Breadcrumbs } from "@/components/Breadcrumbs";
import { DateTool } from "@/components/DateTool";
import { SIGN_FACTS, SIGN_GLYPHS, SIGNS } from "@/lib/chart";
import { formatEt, getAlmanac, getTexts } from "@/lib/evergreen";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta(
  "/zodiac-sign-dates",
  "Zodiac sign dates: the exact days, 2026 to 2028",
  "The dates of all 12 zodiac signs, with the exact minute the Sun moves into each sign in 2026, 2027 and 2028, and a calculator for any birthday.",
);

const YEARS = ["2026", "2027", "2028"];
const SHORT = (utc: string) => new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", timeZone: "America/New_York" }).format(new Date(utc));
// "March 19 or 20" from ["March 20", "March 19"]: the days a date falls on across the three years, in order.
const days = (dates: string[]) => {
  const [month] = dates[0].split(" ");
  const nums = [...new Set(dates.map((d) => Number(d.split(" ")[1])))].sort((a, b) => a - b);
  return `${month} ${nums.join(" or ")}`;
};

export default async function ZodiacSignDates() {
  const [almanac, signTexts] = await Promise.all([getAlmanac(), getTexts("signs")]);
  const sun = almanac.sign_periods.Sun.filter((p) => p.start);
  // Usual range: from the earliest start seen to the latest, in ET, over the three years.
  const usual = SIGNS.map((sign) => {
    const starts = sun.filter((p) => p.sign === sign);
    const ends = almanac.sign_periods.Sun.filter((p) => p.sign === sign && p.end);
    return { sign, starts: [...new Set(starts.map((p) => SHORT(p.start!)))], ends: [...new Set(ends.map((p) => SHORT(new Date(Date.parse(p.end!) - 60_000).toISOString())))] };
  });
  const signLinks = Object.fromEntries(Object.keys(signTexts).map((s) => [s[0].toUpperCase() + s.slice(1), `/signs/${s}`]));
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Breadcrumbs trail={[{ href: "/zodiac-sign-dates", label: "Zodiac sign dates" }]} />
      <h1 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">Zodiac sign dates</h1>
      <p className="mt-3 text-lg text-muted">
        Your zodiac sign is the sign the Sun was in on your birthday. The Sun changes sign around the 19th to 23rd of each
        month, but not on the same day every year: it can shift by a day because our calendar year isn&apos;t exactly as
        long as the Sun&apos;s. Below are the real dates, worked out to the minute.
      </p>

      <div className="mt-6 overflow-x-auto rounded-2xl border border-border bg-surface">
        <table className="w-full text-[0.9375rem]">
          <thead>
            <tr><th className="px-3 py-2 text-left text-muted">Sign</th><th className="px-3 py-2 text-left text-muted">Dates (2026 to 2028)</th><th className="px-3 py-2 text-left text-muted">Element</th></tr>
          </thead>
          <tbody>
            {usual.map((u, i) => (
              <tr key={u.sign}>
                <td className="border-t border-border px-3 py-2 font-semibold">
                  <span aria-hidden="true" className="mr-1 text-accent">{SIGN_GLYPHS[i]}</span>
                  {signLinks[u.sign] ? <Link href={signLinks[u.sign]} className="underline">{u.sign}</Link> : u.sign}
                </td>
                <td className="border-t border-border px-3 py-2">{days(u.starts)} to {days(u.ends)}</td>
                <td className="border-t border-border px-3 py-2">{SIGN_FACTS[u.sign].element}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-sm text-muted">Dates in US Eastern time. Where two dates are shown, it depends on the year: see the exact times below.</p>

      <section aria-labelledby="calc-h" className="mt-10">
        <h2 id="calc-h" className="font-display text-2xl font-semibold">What&apos;s my zodiac sign?</h2>
        <p className="mt-2 text-muted">Enter your birthday. If you were born on a changeover day, we work out the exact minute for your year.</p>
        <div className="mt-4"><DateTool tool="sun-sign" signLinks={signLinks} /></div>
      </section>

      {YEARS.map((y) => (
        <section key={y} aria-labelledby={`y${y}`} className="mt-10">
          <h2 id={`y${y}`} className="font-display text-2xl font-semibold">When the Sun changes sign in {y}</h2>
          <ul className="mt-3 grid gap-1">
            {sun.filter((p) => formatEt(p.start!).includes(`, ${y},`)).map((p) => (
              <li key={p.start}><strong>{p.sign}</strong> season starts {formatEt(p.start!)}</li>
            ))}
          </ul>
        </section>
      ))}
      <p className="mt-8 text-[0.9375rem]">
        Your Sun sign is only part of the story. <Link href="/calculators/big-three" className="text-accent underline">Find your Big Three</Link> or
        see <Link href="/calculators" className="text-accent underline">all calculators</Link>.
      </p>
    </div>
  );
}
