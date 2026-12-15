import Link from "next/link";

import { SIGN_GLYPHS, SIGNS } from "@/lib/chart";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta(
  "/horoscope",
  "Daily horoscopes for every sign",
  "Free daily horoscopes for all 12 signs, written from the real sky with the exact time of every event.",
);

// Sun-sign date ranges are approximate: the Sun's entry into each sign shifts by a day between years.
const RANGES = ["Mar 21–Apr 19", "Apr 20–May 20", "May 21–Jun 20", "Jun 21–Jul 22", "Jul 23–Aug 22", "Aug 23–Sep 22",
  "Sep 23–Oct 22", "Oct 23–Nov 21", "Nov 22–Dec 21", "Dec 22–Jan 19", "Jan 20–Feb 18", "Feb 19–Mar 20"];

export default function HoroscopeIndex() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="font-display text-3xl font-semibold sm:text-4xl">Daily horoscopes</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">
        Pick your Sun sign. Each reading is built from what the planets are actually doing today, and shows its working.
      </p>
      <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {SIGNS.map((s, i) => (
          <li key={s}>
            <Link href={`/horoscope/${s.toLowerCase()}`} className="flex min-h-11 flex-col rounded-2xl border border-border bg-surface p-4 hover:bg-surface-2">
              <span aria-hidden="true" className="text-2xl text-accent">{SIGN_GLYPHS[i]}</span>
              <span className="mt-1 font-display text-lg font-semibold">{s}</span>
              <span className="text-sm text-muted">{RANGES[i]}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-sm text-muted">Born on a cusp date? The <Link href="/birth-chart" className="underline">birth chart</Link> tells you your exact Sun sign.</p>
    </div>
  );
}
