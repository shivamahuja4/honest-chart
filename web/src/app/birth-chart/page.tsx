import { BirthChartTool } from "@/components/BirthChartTool";
import { JsonLd } from "@/components/JsonLd";
import { PLACEMENTS, getTexts, placementSlug } from "@/lib/evergreen";
import { pageMeta } from "@/lib/meta";
import { SITE, absoluteUrl } from "@/lib/site";

const TITLE = "Free birth chart calculator with Big Three";
const DESCRIPTION =
  "Calculate your free natal chart: Sun, Moon and rising sign, a full chart wheel, placements, houses and aspects. Accurate to the arcsecond, nothing stored.";

export const metadata = pageMeta("/birth-chart", TITLE, DESCRIPTION);

// Links from results to reading pages, only for texts that are approved (an unapproved page is never linked).
async function readingLinks() {
  const [placements, signs, yearly] = await Promise.all([getTexts("placements"), getTexts("signs"), getTexts("yearly-2027")]);
  const links: Record<string, string> = {};
  for (const [body, sign] of PLACEMENTS) {
    const slug = placementSlug(body, sign);
    if (placements[slug]) links[`${body}|${sign}`] = `/placements/${slug}`;
  }
  for (const slug of Object.keys(signs)) links[`sign|${slug}`] = `/signs/${slug}`;
  for (const slug of Object.keys(yearly)) links[`yearly|${slug}`] = `/horoscope/${slug}/2027`;
  return links;
}

export default async function BirthChartPage() {
  const links = await readingLinks();
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: `${SITE.name} birth chart calculator`,
          url: absoluteUrl("/birth-chart"),
          applicationCategory: "LifestyleApplication",
          operatingSystem: "Any",
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          description: DESCRIPTION,
        }}
      />
      <h1 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">Your birth chart</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">
        Enter when and where you were born. You&apos;ll get your Sun, Moon and rising sign, a chart wheel and every
        placement, calculated with the Swiss Ephemeris.
      </p>
      <div className="mt-8">
        <BirthChartTool links={links} />
      </div>
    </div>
  );
}
