import Link from "next/link";
import { notFound } from "next/navigation";

import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { RetroAnswer, RetroTable } from "@/components/Retrograde";
import { getTexts, skyEvents, getAlmanac } from "@/lib/evergreen";
import { pageMeta } from "@/lib/meta";
import { absoluteUrl } from "@/lib/site";
import { formatLongDate } from "@/lib/sky";
import { RETRO_PLANETS, getRetroStatuses, retroFromSlug } from "@/lib/tools";

// 8 fixed pages, rebuilt once a day with the "daily" tag.
export function generateStaticParams() {
  return RETRO_PLANETS.map((p) => ({ planet: p.toLowerCase() }));
}

export async function generateMetadata({ params }: PageProps<"/retrograde/[planet]">) {
  const p = retroFromSlug((await params).planet);
  if (!p) return {};
  return pageMeta(
    `/retrograde/${p.toLowerCase()}`,
    `Is ${p} retrograde right now? Dates 2026 to 2028`,
    `Is ${p} in retrograde today? The live answer, the exact minute it turns, and every ${p} retrograde from 2026 to 2028 with its signs and degrees.`,
  );
}

export default async function PlanetRetrograde({ params }: PageProps<"/retrograde/[planet]">) {
  const planet = retroFromSlug((await params).planet);
  if (!planet) notFound();
  const { today, statuses } = await getRetroStatuses();
  const s = statuses.find((x) => x.planet === planet)!;
  // Mercury retrogrades also have explained event pages; link the approved ones.
  const events = planet === "Mercury" ? skyEvents(await getAlmanac()).filter((e) => e.kind === "mercury-retrograde") : [];
  const texts = planet === "Mercury" ? await getTexts("events") : {};
  const explained = events.filter((e) => texts[e.slug]);
  const others = RETRO_PLANETS.filter((p) => p !== planet);
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Breadcrumbs trail={[{ href: "/retrograde", label: "Retrograde planets" }, { href: `/retrograde/${planet.toLowerCase()}`, label: planet }]} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebPage", name: `Is ${planet} retrograde? ${formatLongDate(today)}`, url: absoluteUrl(`/retrograde/${planet.toLowerCase()}`), dateModified: today }} />
      <p className="text-sm text-muted">{formatLongDate(today)}</p>
      <h1 className="mt-1 font-display text-3xl font-semibold leading-tight sm:text-4xl">Is {planet} retrograde right now?</h1>
      <p className={`mt-4 rounded-2xl border p-5 text-lg ${s.current ? "border-accent bg-accent-soft" : "border-border bg-surface"}`}>
        <RetroAnswer s={s} />
      </p>
      <section aria-labelledby="dates-h" className="mt-8">
        <h2 id="dates-h" className="font-display text-xl font-semibold">Every {planet} retrograde, 2026 to 2028</h2>
        <div className="mt-3"><RetroTable s={s} /></div>
        <p className="mt-2 text-sm text-muted">Times are US Eastern, to the minute. Degrees are where {planet} stands in its sign when it turns.</p>
      </section>
      {explained.length ? (
        <section aria-labelledby="explained-h" className="mt-8">
          <h2 id="explained-h" className="font-display text-xl font-semibold">What each one means for your sign</h2>
          <ul className="mt-2 list-disc pl-5">
            {explained.map((e) => <li key={e.slug}><Link href={`/events/${e.slug}`} className="text-accent underline">{texts[e.slug].title}</Link></li>)}
          </ul>
        </section>
      ) : null}
      <p className="mt-8 text-[0.9375rem]">
        Other planets: {others.map((p, i) => <span key={p}>{i ? ", " : ""}<Link href={`/retrograde/${p.toLowerCase()}`} className="text-accent underline">{p}</Link></span>)}.
        {" "}<Link href="/retrograde" className="text-accent underline">All planets today</Link>.
      </p>
    </div>
  );
}
