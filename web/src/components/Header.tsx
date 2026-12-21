import Link from "next/link";

import { STRIP, getNavSections } from "@/lib/nav";
import { SITE } from "@/lib/site";

import { DesktopNav, MobileMenu, NavStrip } from "./SiteMenu";
import { ThemeToggle } from "./ThemeToggle";

// Wide screens: the logo, a dropdown for each section (Horoscopes, Charts & tools, Learn, Blog) and a
// "Free birth chart" button. Phones and tablets: the logo, a Menu button with every section, and a swipeable
// strip of the most used pages, so Horoscopes, Birth chart and Blog are one tap away.
export async function Header() {
  const sections = await getNavSections();
  const live = new Set(sections.flatMap((s) => s.links.map((l) => l.href)));
  const strip = STRIP.filter((l) => live.has(l.href));
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-bg/95 backdrop-blur supports-[backdrop-filter]:bg-bg/85">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2">
        <Link href="/" className="flex items-center gap-2 whitespace-nowrap py-2 font-display text-xl font-semibold tracking-tight">
          <span aria-hidden="true" className="text-accent">✶</span>
          {SITE.name}
        </Link>
        <nav aria-label="Main" className="hidden lg:block">
          <DesktopNav sections={sections} />
        </nav>
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <Link
            href="/birth-chart"
            className="hidden min-h-11 items-center whitespace-nowrap rounded-full bg-accent px-4 text-[0.9375rem] font-medium text-accent-text hover:opacity-90 lg:inline-flex"
          >
            Free birth chart
          </Link>
          <div className="lg:hidden">
            <MobileMenu sections={sections} />
          </div>
        </div>
      </div>
      <nav aria-label="Popular" className="lg:hidden">
        <NavStrip links={strip} />
      </nav>
    </header>
  );
}
