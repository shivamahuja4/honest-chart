import Link from "next/link";

import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { RetroAnswer } from "@/components/Retrograde";
import { glyph } from "@/lib/chart";
import { pageMeta } from "@/lib/meta";
import { absoluteUrl } from "@/lib/site";
import { formatLongDate } from "@/lib/sky";
import { getRetroStatuses } from "@/lib/tools";

export const metadata = pageMeta(
  "/retrograde",
  "What planets are retrograde now? Live, with exact dates",
  "Is Mercury retrograde right now? Which planets are retrograde today, when each one turns direct, and every retrograde from 2026 to 2028, to the minute.",
);

export default async function RetrogradeNow() {
  const { today, statuses } = await getRetroStatuses();
  const retro = statuses.filter((s) => s.current);
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Breadcrumbs trail={[{ href: "/retrograde", label: "Retrograde planets" }]} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebPage", name: `Retrograde planets, ${formatLongDate(today)}`, url: absoluteUrl("/retrograde"), dateModified: today }} />
      <p className="text-sm text-muted">{formatLongDate(today)}</p>
      <h1 className="mt-1 font-display text-3xl font-semibold leading-tight sm:text-4xl">What planets are retrograde now?</h1>
      <p className="mt-3 text-lg">
        {retro.length ? <>Today {retro.length === 1 ? "one planet is" : `${retro.length} planets are`} retrograde: <strong>{retro.map((s) => s.planet).join(", ")}</strong>.</> : <>No planet is retrograde today.</>}
      </p>
      <p className="mt-2 text-muted">
        A planet is retrograde when, seen from Earth, it seems to move backwards through the zodiac. It is an effect of our
        viewpoint: no planet really reverses. The Sun and Moon are never retrograde.
      </p>
      <ul className="mt-6 grid gap-3">
        {statuses.map((s) => (
          <li key={s.planet} className={`rounded-2xl border p-4 ${s.current ? "border-accent bg-accent-soft" : "border-border bg-surface"}`}>
            <h2 className="font-display text-xl font-semibold">
              <span aria-hidden="true" className="mr-2 text-accent">{glyph(s.planet)}</span>
              <Link href={`/retrograde/${s.planet.toLowerCase()}`} className="hover:underline">Is {s.planet} retrograde?</Link>
            </h2>
            <p className="mt-1"><RetroAnswer s={s} /></p>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-sm text-muted">
        Times are US Eastern. A station is the moment a planet&apos;s apparent speed reaches zero; we find it to the second.
        This page updates just after midnight ET each day. <Link href="/how-we-calculate" className="underline">How we calculate</Link>
      </p>
    </div>
  );
}
