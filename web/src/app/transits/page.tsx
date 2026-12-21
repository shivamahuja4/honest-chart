import Link from "next/link";

import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { TransitsTool } from "@/components/TransitsTool";
import { pageMeta } from "@/lib/meta";
import { SITE, absoluteUrl } from "@/lib/site";

const TITLE = "Your transits today: today's sky on your chart";
const DESCRIPTION =
  "Free personal transits: which planets touch your own birth chart today, the exact time each aspect peaks, and which of your houses the Moon is in. Remembered on your device if you like.";

export const metadata = pageMeta("/transits", TITLE, DESCRIPTION, true);

export default function TransitsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Breadcrumbs trail={[{ href: "/transits", label: "Your transits today" }]} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebApplication", name: `${SITE.name} personal transits`, url: absoluteUrl("/transits"),
        applicationCategory: "LifestyleApplication", operatingSystem: "Any", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, description: DESCRIPTION }} />
      <h1 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">Your transits today</h1>
      <p className="mt-3 text-lg text-muted">
        A daily horoscope for your Sun sign is shared with one in twelve people. Transits are yours alone: where today&apos;s
        planets touch the exact degrees of your own birth chart, and when.
      </p>
      <div className="mt-8"><TransitsTool /></div>
      <p className="mt-10 text-[0.9375rem]">
        The sky for everyone: <Link href="/today" className="text-accent underline">today&apos;s sky</Link> and{" "}
        <Link href="/horoscope" className="text-accent underline">daily horoscopes</Link>.
      </p>
    </div>
  );
}
