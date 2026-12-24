import Link from "next/link";

import { getTexts } from "@/lib/evergreen";

export type HoroscopeTab = "today" | "tomorrow" | "weekly" | "monthly" | "love" | "2027";
export const TABS: [HoroscopeTab, string, string][] = [
  ["today", "Today", ""],
  ["tomorrow", "Tomorrow", "/tomorrow"],
  ["weekly", "This week", "/weekly"],
  ["monthly", "This month", "/monthly"],
  ["love", "Love", "/love"],
  ["2027", "2027", "/2027"],
];

// Today, tomorrow, this week, this month, love and 2027 for one sign: one row, scrollable on phones. The yearly tab
// shows only once that sign's text is approved.
export async function HoroscopeTabs({ slug, current }: { slug: string; current: HoroscopeTab }) {
  const yearly = await getTexts("yearly-2027");
  return (
    <nav aria-label="Horoscope" className="-mx-4 w-[calc(100%+2rem)] sm:mx-0 sm:w-auto">
      <ul className="flex gap-2 overflow-x-auto px-4 pb-1 sm:px-0 [scrollbar-width:thin]">
        {TABS.filter(([tab]) => tab !== "2027" || yearly[slug]).map(([tab, label, suffix]) => (
          <li key={tab} className="shrink-0">
            <Link
              href={`/horoscope/${slug}${suffix}`}
              aria-current={tab === current ? "page" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full border px-4 text-[0.9375rem] ${tab === current ? "border-accent bg-accent-soft font-medium" : "border-border hover:bg-surface-2"}`}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
