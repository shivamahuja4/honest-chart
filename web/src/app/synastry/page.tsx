import Link from "next/link";

import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { SynastryTool } from "@/components/SynastryTool";
import { COMPATIBILITY_PAIRS, getTexts, pairSlug } from "@/lib/evergreen";
import { pageMeta } from "@/lib/meta";
import { SITE, absoluteUrl } from "@/lib/site";

const TITLE = "Synastry chart: compare two birth charts free";
const DESCRIPTION =
  "Free synastry calculator: compare your birth chart with a partner's or a friend's. Every aspect between your planets, with orbs, and where you land in each other's houses.";

export const metadata = pageMeta("/synastry", TITLE, DESCRIPTION, true);

export default async function SynastryPage() {
  const texts = await getTexts("compatibility");
  const pairLinks = Object.fromEntries(
    COMPATIBILITY_PAIRS.filter(([x, y]) => texts[pairSlug(x, y)]).map(([x, y]) => [`${x}|${y}`, `/compatibility/${pairSlug(x, y)}`]),
  );
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Breadcrumbs trail={[{ href: "/synastry", label: "Synastry chart" }]} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebApplication", name: `${SITE.name} synastry chart`, url: absoluteUrl("/synastry"),
        applicationCategory: "LifestyleApplication", operatingSystem: "Any", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, description: DESCRIPTION }} />
      <h1 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">Synastry: compare two birth charts</h1>
      <p className="mt-3 max-w-3xl text-lg text-muted">
        Synastry lays one person&apos;s chart over another&apos;s: a partner, a friend, a parent. It shows how your planets talk
        to each other, which goes much further than comparing Sun signs. Birth times make it sharper, but you can compare
        without them.
      </p>
      <div className="mt-8">
        <SynastryTool pairLinks={pairLinks} />
      </div>
      <p className="mt-10 text-[0.9375rem]">
        Only know your Sun signs? Try <Link href="/compatibility" className="text-accent underline">sign compatibility</Link>.
        Want your own chart first? <Link href="/birth-chart" className="text-accent underline">Free birth chart</Link>.
      </p>
    </div>
  );
}
