import Link from "next/link";

import { Breadcrumbs } from "@/components/Breadcrumbs";
import { CompositeTool } from "@/components/CompositeTool";
import { JsonLd } from "@/components/JsonLd";
import { pageMeta } from "@/lib/meta";
import { SITE, absoluteUrl } from "@/lib/site";

const TITLE = "Composite chart calculator: your relationship chart";
const DESCRIPTION =
  "Free composite chart: one birth chart for your relationship, made from the midpoints of both people's planets. Sun, Moon, rising and every aspect inside it.";

export const metadata = pageMeta("/composite", TITLE, DESCRIPTION);

export default function CompositePage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Breadcrumbs trail={[{ href: "/composite", label: "Composite chart" }]} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebApplication", name: `${SITE.name} composite chart`, url: absoluteUrl("/composite"),
        applicationCategory: "LifestyleApplication", operatingSystem: "Any", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, description: DESCRIPTION }} />
      <h1 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">Composite chart: the chart of your relationship</h1>
      <p className="mt-3 max-w-3xl text-lg text-muted">
        Synastry compares two charts. A composite chart blends them into one: each planet sits halfway between where it was
        for each of you. Astrologers read it as the relationship&apos;s own personality, separate from either person.
      </p>
      <div className="mt-8"><CompositeTool /></div>
      <p className="mt-10 text-[0.9375rem]">
        Compare your charts planet by planet with <Link href="/synastry" className="text-accent underline">synastry</Link>, or start with{" "}
        <Link href="/compatibility" className="text-accent underline">sign compatibility</Link>.
      </p>
    </div>
  );
}
