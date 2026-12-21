import Link from "next/link";

import { Breadcrumbs } from "@/components/Breadcrumbs";
import { BIRTHDAYS, MONTH_NAMES, birthdayYears, summarize } from "@/lib/birthdays";
import { SIGN_GLYPHS, SIGNS } from "@/lib/chart";
import { getAlmanac } from "@/lib/evergreen";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta(
  "/birthday",
  "Zodiac sign by birthday: all 366 days",
  "Find the zodiac sign for any birthday, from January 1 to December 31, with the exact cusp times, decans, elements and birthstones.",
);

export default async function BirthdayHub() {
  const almanac = await getAlmanac();
  const rows = BIRTHDAYS.map((b) => ({ b, s: summarize(birthdayYears(almanac, b)) }));
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Breadcrumbs trail={[{ href: "/birthday", label: "Birthdays" }]} />
      <h1 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">Zodiac sign by birthday</h1>
      <p className="mt-3 text-lg text-muted">
        Pick your birthday to see your zodiac sign, decan, element and birthstone. Days marked with two glyphs are cusp days: the
        Sun changes sign that day in some years, and we show the exact minute.
      </p>
      {MONTH_NAMES.map((name, m) => (
        <section key={name} aria-labelledby={`m${m}`} className="mt-8">
          <h2 id={`m${m}`} className="font-display text-xl font-semibold">{name}</h2>
          <ul className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-7">
            {rows.filter((r) => r.b.month === m + 1).map(({ b, s }) => (
              <li key={b.slug}>
                <Link
                  href={`/birthday/${b.slug}`}
                  className={`flex min-h-11 flex-col items-center justify-center rounded-xl border p-1 text-center hover:bg-surface-2 ${s.cusp ? "border-accent bg-accent-soft" : "border-border bg-surface"}`}
                  aria-label={`${b.label}: ${s.signs.join(" or ")}`}
                >
                  <span className="font-semibold">{b.day}</span>
                  <span aria-hidden="true" className="text-xs text-muted">{s.signs.map((x) => SIGN_GLYPHS[SIGNS.indexOf(x as (typeof SIGNS)[number])]).join("")}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="mt-8 text-[0.9375rem]">
        See the full table on <Link href="/zodiac-sign-dates" className="text-accent underline">zodiac sign dates</Link>, or go further with{" "}
        <Link href="/calculators/big-three" className="text-accent underline">your Big Three</Link>.
      </p>
    </div>
  );
}
