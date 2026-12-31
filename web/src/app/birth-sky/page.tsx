import Link from "next/link";

import { BirthSkyTool } from "@/components/BirthSkyTool";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import type { BirthSkyChart } from "@/lib/birthSky";
import { readingLinks } from "@/lib/evergreen";
import { pageMeta } from "@/lib/meta";
import sample from "@/lib/sampleSky.json";
import { SITE, absoluteUrl } from "@/lib/site";

const TITLE = "3D birth chart: the sky you were born under";
const DESCRIPTION =
  "Stand inside the sky at the moment you were born, in 3D. Look around, tap a planet, then watch the whole sky fold into your birth chart. Free, nothing stored.";

export const metadata = pageMeta("/birth-sky", TITLE, DESCRIPTION, true);

export default async function BirthSkyPage() {
  const links = await readingLinks();
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <Breadcrumbs trail={[{ href: "/birth-sky", label: "3D birth sky" }]} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebApplication", name: `${SITE.name} 3D birth sky`, url: absoluteUrl("/birth-sky"),
        applicationCategory: "LifestyleApplication", operatingSystem: "Any", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, description: DESCRIPTION }} />
      <h1 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">Stand inside the sky you were born under</h1>
      <p className="mt-3 mb-6 max-w-3xl text-lg text-muted">
        A birth chart is a map of a real sky. Look around it, tap a planet, then watch it fold into the wheel.
      </p>
      <BirthSkyTool sample={sample as unknown as BirthSkyChart} links={links} />
      <section aria-labelledby="how-h" className="mt-12 max-w-3xl">
        <h2 id="how-h" className="font-display text-2xl font-semibold">How the sky becomes a chart</h2>
        <p className="mt-3">
          The Sun, Moon and planets all travel along one narrow belt of sky. That belt is the zodiac. Step outside it, look
          down, and it is a ring with the planets sitting in it. That ring is your chart wheel.
        </p>
        <p className="mt-3">
          The left edge of the wheel is the eastern horizon, where your rising sign was coming up. Planets drawn in the top half
          were above the horizon when you were born, and those in the bottom half were below it, under your feet. Pluto is the
          one likely exception, because its path strays furthest from the belt.
        </p>
        <h2 className="mt-8 font-display text-2xl font-semibold">What is real and what is drawn</h2>
        <ul className="mt-3 grid list-disc gap-2 pl-5">
          <li><strong>Real:</strong> where every planet, bright star and the Milky Way stood, and the Moon&apos;s phase. The planets come from the Swiss Ephemeris, and we check their heights in the sky against NASA&apos;s data.</li>
          <li><strong>Drawn larger:</strong> the Sun, Moon and planets. At true size most would be dots. Where two would overlap, we nudge them apart.</li>
          <li><strong>Made up:</strong> the lake, the mountains and the planets&apos; surfaces are artwork. By day we keep the stars faintly visible, though you wouldn&apos;t have seen them.</li>
        </ul>
        <h2 className="mt-8 font-display text-2xl font-semibold">Why the signs don&apos;t line up with the constellations</h2>
        <p className="mt-3">
          Turn on the constellations and you&apos;ll see that the signs sit in different places from the star patterns with the same names. That isn&apos;t
          a mistake. Western astrology uses the tropical zodiac: twelve equal signs that start where the Sun stands at the March equinox. The Earth&apos;s slow
          wobble has moved that point against the stars by about one sign in two thousand years.
        </p>
        <p className="mt-6 text-[0.9375rem]">
          More in <Link href="/how-we-calculate" className="text-accent underline">how we calculate</Link>, or read your placements on the{" "}
          <Link href="/birth-chart" className="text-accent underline">birth chart page</Link>.
        </p>
      </section>
    </div>
  );
}
