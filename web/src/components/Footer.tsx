import Link from "next/link";

import { SITE } from "@/lib/site";

import { InstallApp } from "./InstallApp";

const LINKS = [
  { href: "/today", label: "Today's sky" },
  { href: "/blog", label: "Blog" },
  { href: "/about", label: "About" },
  { href: "/how-we-calculate", label: "How we calculate" },
  { href: "/contact", label: "Contact" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
];

export function Footer() {
  return (
    <footer className="mt-16 border-t border-border bg-surface-2">
      <div className="mx-auto max-w-5xl space-y-4 px-4 py-8 text-sm text-muted">
        <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-text hover:underline">
              {l.label}
            </Link>
          ))}
        </nav>
        <p>
          Astrology here is a lens for reflection and entertainment. It is not medical, legal, financial or
          relationship advice.
        </p>
        <p>
          Positions from the Swiss Ephemeris by Astrodienst AG. City data from{" "}
          <a href="https://www.geonames.org/" className="underline">GeoNames</a> (CC BY 4.0). Our{" "}
          <a href={SITE.sourceUrl} className="underline">source code</a> is open under the AGPL-3.0.
        </p>
        <InstallApp />
      </div>
    </footer>
  );
}
