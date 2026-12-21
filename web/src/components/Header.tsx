import Link from "next/link";

import { PRIMARY_NAV, STRIP_ORDER, getNavSections } from "@/lib/nav";
import { SITE } from "@/lib/site";

import { NavLinks, SiteMenu } from "./SiteMenu";
import { ThemeToggle } from "./ThemeToggle";

// Desktop: one bar with the main links, the theme switch and a Menu button for everything else.
// Phones: the logo row, then a swipeable strip of the main links, so Horoscopes, Birth chart and Blog are always one
// tap away; the Menu button opens every section.
export async function Header() {
  const sections = await getNavSections();
  const live = new Set(sections.flatMap((s) => s.links.map((l) => l.href)));
  const primary = PRIMARY_NAV.filter((l) => live.has(l.href));
  const strip = [...primary].sort((a, b) => STRIP_ORDER.indexOf(a.href) - STRIP_ORDER.indexOf(b.href));
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-bg/95 backdrop-blur supports-[backdrop-filter]:bg-bg/85">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2">
        <Link href="/" className="flex items-center gap-2 whitespace-nowrap py-2 font-display text-xl font-semibold tracking-tight">
          <span aria-hidden="true" className="text-accent">✶</span>
          {SITE.name}
        </Link>
        <div className="flex items-center gap-1">
          <nav aria-label="Main" className="hidden md:block">
            <NavLinks links={primary} variant="bar" />
          </nav>
          <ThemeToggle />
          <SiteMenu sections={sections} />
        </div>
      </div>
      <nav aria-label="Main" className="md:hidden">
        <NavLinks links={strip} variant="strip" />
      </nav>
    </header>
  );
}
