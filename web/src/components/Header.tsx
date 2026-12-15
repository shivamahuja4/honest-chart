import Link from "next/link";

import { SITE } from "@/lib/site";

import { ThemeToggle } from "./ThemeToggle";

// "How we calculate" and "About" are in the footer too, so they drop out of the header on narrow phones.
const NAV = [
  { href: "/horoscope", label: "Horoscopes", className: "" },
  { href: "/today", label: "Today", className: "hidden sm:block" },
  { href: "/birth-chart", label: "Birth chart", short: "Chart", className: "" },
  { href: "/how-we-calculate", label: "How we calculate", className: "hidden sm:block" },
  { href: "/about", label: "About", className: "hidden sm:block" },
];

export function Header() {
  return (
    <header className="border-b border-border">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="whitespace-nowrap font-display text-xl font-semibold tracking-tight">
          {SITE.name}
        </Link>
        <nav aria-label="Main" className="flex items-center gap-0.5 text-[0.9375rem] sm:gap-1">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className={`whitespace-nowrap rounded-full px-2 py-2.5 text-muted hover:bg-surface-2 hover:text-text sm:px-3 ${item.className}`}>
              {"short" in item ? (
                <>
                  <span className="sm:hidden">{item.short}</span>
                  <span className="hidden sm:inline">{item.label}</span>
                </>
              ) : (
                item.label
              )}
            </Link>
          ))}
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
