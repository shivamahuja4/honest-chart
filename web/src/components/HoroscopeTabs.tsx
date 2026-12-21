import Link from "next/link";

export type HoroscopeTab = "today" | "tomorrow" | "weekly" | "monthly" | "love";
export const TABS: [HoroscopeTab, string, string][] = [
  ["today", "Today", ""],
  ["tomorrow", "Tomorrow", "/tomorrow"],
  ["weekly", "This week", "/weekly"],
  ["monthly", "This month", "/monthly"],
  ["love", "Love", "/love"],
];

// Today, tomorrow, this week, this month and love for one sign: one row, scrollable on phones.
export function HoroscopeTabs({ slug, current }: { slug: string; current: HoroscopeTab }) {
  return (
    <nav aria-label="Horoscope" className="-mx-4 w-[calc(100%+2rem)] sm:mx-0 sm:w-auto">
      <ul className="flex gap-2 overflow-x-auto px-4 pb-1 sm:px-0 [scrollbar-width:thin]">
        {TABS.map(([tab, label, suffix]) => (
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
