import Link from "next/link";
import { notFound } from "next/navigation";

import { BirthChartTool } from "@/components/BirthChartTool";
import { BirthMoonTool } from "@/components/BirthMoonTool";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { DateTool, type ResultReading } from "@/components/DateTool";
import { JsonLd } from "@/components/JsonLd";
import { SharedResult } from "@/components/SharedResult";
import { SolarReturnTool } from "@/components/SolarReturnTool";
import { PLACEMENTS, getTexts, placementSlug } from "@/lib/evergreen";
import { pageMeta } from "@/lib/meta";
import { SITE, absoluteUrl } from "@/lib/site";
import { CALCULATORS, calculatorFromSlug, getToday } from "@/lib/tools";

// 16 fixed pages, one per calculator (CALCULATORS in src/lib/tools.ts).
export function generateStaticParams() {
  return CALCULATORS.map((c) => ({ tool: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/calculators/[tool]">) {
  const c = calculatorFromSlug((await params).tool);
  return c ? pageMeta(`/calculators/${c.slug}`, c.title, c.description) : {};
}

// Links to approved reading pages only, as on the birth chart page.
async function readingLinks() {
  const [placements, signs] = await Promise.all([getTexts("placements"), getTexts("signs")]);
  const links: Record<string, string> = {};
  for (const [body, sign] of PLACEMENTS) {
    const slug = placementSlug(body, sign);
    if (placements[slug]) links[`${body}|${sign}`] = `/placements/${slug}`;
  }
  for (const slug of Object.keys(signs)) links[`sign|${slug}`] = `/signs/${slug}`;
  const signLinks = Object.fromEntries(Object.keys(signs).map((s) => [s[0].toUpperCase() + s.slice(1), `/signs/${s}`]));
  return { links, signLinks };
}

// Approved life path and Chinese zodiac readings, shown under the matching result.
async function resultReadings(): Promise<Record<string, ResultReading>> {
  const [lp, cz] = await Promise.all([getTexts("life-path"), getTexts("chinese-zodiac")]);
  return Object.fromEntries([
    ...Object.entries(lp).map(([n, t]) => [`life-path|${n}`, { href: `/life-path-number/${n}`, title: t.title, description: t.description }]),
    ...Object.entries(cz).map(([a, t]) => [`chinese|${a}`, { href: `/chinese-zodiac/${a}`, title: t.title, description: t.description }]),
  ]);
}

export default async function CalculatorPage({ params }: PageProps<"/calculators/[tool]">) {
  const c = calculatorFromSlug((await params).tool);
  if (!c) notFound();
  const [{ links, signLinks }, readings] = await Promise.all([readingLinks(), resultReadings()]);
  const others = CALCULATORS.filter((x) => x.slug !== c.slug);
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Breadcrumbs trail={[{ href: "/calculators", label: "Calculators" }, { href: `/calculators/${c.slug}`, label: c.name }]} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: `${SITE.name} ${c.name.toLowerCase()}`,
          url: absoluteUrl(`/calculators/${c.slug}`),
          applicationCategory: "LifestyleApplication",
          operatingSystem: "Any",
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          description: c.description,
        }}
      />
      <h1 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">{c.name}</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">{c.lead}</p>
      <SharedResult />
      <div className="mt-8">
        {c.kind.type === "chart" ? (
          <BirthChartTool links={links} focus={c.kind.focus} sharePath={`/calculators/${c.slug}`}
            submitLabel={c.button} />
        ) : c.kind.type === "custom" ? (
          c.kind.tool === "solar-return" ? <SolarReturnTool thisYear={Number((await getToday()).slice(0, 4))} /> : <BirthMoonTool />
        ) : (
          <DateTool tool={c.kind.tool} signLinks={signLinks} readings={readings} />
        )}
      </div>
      <nav aria-labelledby="more-h" className="mt-12">
        <h2 id="more-h" className="font-display text-xl font-semibold">More free calculators</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {others.map((o) => (
            <li key={o.slug}>
              <Link href={`/calculators/${o.slug}`} className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-[0.9375rem] hover:bg-surface-2">{o.name}</Link>
            </li>
          ))}
          <li><Link href="/birth-chart" className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-[0.9375rem] hover:bg-surface-2">Full birth chart</Link></li>
        </ul>
      </nav>
    </div>
  );
}
