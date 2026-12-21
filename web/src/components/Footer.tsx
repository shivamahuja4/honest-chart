import Link from "next/link";

import { getNavSections } from "@/lib/nav";
import { SITE } from "@/lib/site";


const LEGAL = [
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
];

export async function Footer() {
  const sections = await getNavSections();
  return (
    <footer className="mt-16 border-t border-border bg-surface-2">
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 text-sm text-muted">
        <nav aria-label="Footer" className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
          {sections.map((s) => (
            <section key={s.heading}>
              <h2 className="font-semibold text-text">{s.heading}</h2>
              <ul className="mt-2 grid gap-1">
                {[...s.links, ...(s.heading === "About" ? LEGAL : [])].map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="inline-block py-1 hover:text-text hover:underline">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </nav>
        <div className="space-y-3 border-t border-border pt-6">
          <p>
            Astrology here is a lens for reflection and entertainment. It is not medical, legal, financial or
            relationship advice.
          </p>
          <p>
            Positions from the Swiss Ephemeris by Astrodienst AG. City data from{" "}
            <a href="https://www.geonames.org/" className="underline">GeoNames</a> (CC BY 4.0). Our{" "}
            <a href={SITE.sourceUrl} className="underline">source code</a> is open under the AGPL-3.0.
          </p>
        </div>
      </div>
    </footer>
  );
}
