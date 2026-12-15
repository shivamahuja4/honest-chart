import Link from "next/link";

import { JsonLd } from "@/components/JsonLd";
import { MySign } from "@/components/MySign";
import { getTexts } from "@/lib/evergreen";
import { pageMeta } from "@/lib/meta";
import { SITE } from "@/lib/site";

export const metadata = pageMeta("/", `${SITE.name}: free, accurate birth charts`, SITE.description);

const PROMISES = [
  {
    title: "Calculated carefully",
    body: "Planet positions come from the Swiss Ephemeris and are checked against NASA's data in every build. We publish our house system, node type and orbs.",
  },
  {
    title: "Written from the real sky",
    body: "Every horoscope names the actual transits behind it, with times, so you can see why it says what it says.",
  },
  {
    title: "Free, with no tricks",
    body: "No hidden trials, no fear-based upsells, no fake countdowns. Astrology as a lens for reflection, not a verdict.",
  },
];

export default async function Home() {
  const [guides, yearly] = await Promise.all([getTexts("signs"), getTexts("yearly-2027")]);
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: SITE.name,
          url: SITE.url,
          description: SITE.description,
        }}
      />
      <section className="mx-auto max-w-5xl px-4 pb-10 pt-14 sm:pt-20">
        <h1 className="max-w-3xl font-display text-4xl leading-tight font-semibold sm:text-5xl">
          Your birth chart, calculated carefully and explained like a friend.
        </h1>
        <p className="mt-5 max-w-2xl text-lg text-muted">
          Free Western astrology: your Sun, Moon and rising sign, your full chart and a daily horoscope built from
          what the planets are actually doing today.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/birth-chart"
            className="inline-flex min-h-11 items-center rounded-full bg-accent px-5 font-medium text-accent-text hover:opacity-90"
          >
            Get my birth chart
          </Link>
          <Link href="/how-we-calculate" className="inline-flex min-h-11 items-center rounded-full border border-border px-5 font-medium hover:bg-surface-2">
            See how we calculate
          </Link>
        </div>
      </section>
      <section aria-label="Your sign" className="mx-auto mb-10 max-w-5xl px-4">
        <div className="rounded-2xl border border-border bg-surface p-5">
          <MySign guides={Object.keys(guides)} yearly={Object.keys(yearly)} />
        </div>
      </section>
      <section aria-label="What makes us different" className="mx-auto grid max-w-5xl gap-4 px-4 sm:grid-cols-3">
        {PROMISES.map((p) => (
          <div key={p.title} className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="font-display text-lg font-semibold">{p.title}</h2>
            <p className="mt-2 text-[0.9375rem] text-muted">{p.body}</p>
          </div>
        ))}
      </section>
    </>
  );
}
