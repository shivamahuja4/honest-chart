import { notFound } from "next/navigation";

import { EvergreenArticle, FactsBox, Unavailable } from "@/components/Evergreen";
import { SIGN_FACTS, SIGNS } from "@/lib/chart";
import { type Period, formatEt, getAlmanac, getTexts, pairSlug, placementSlug, signFromSlug, signSlug } from "@/lib/evergreen";
import { pageMeta } from "@/lib/meta";

export function generateStaticParams() {
  return SIGNS.map((s) => ({ sign: signSlug(s) }));
}

export async function generateMetadata({ params }: PageProps<"/signs/[sign]">) {
  const slug = (await params).sign;
  const text = (await getTexts("signs"))[slug];
  return text ? pageMeta(`/signs/${slug}`, text.title, text.description) : {};
}

async function sunPeriods(sign: string): Promise<Period[] | null> {
  try {
    return (await getAlmanac()).sign_periods.Sun.filter((p) => p.sign === sign);
  } catch (e) {
    console.error("Almanac unavailable", e);
    return null;
  }
}

export default async function SignGuide({ params }: PageProps<"/signs/[sign]">) {
  const slug = (await params).sign;
  const sign = signFromSlug(slug);
  const text = (await getTexts("signs"))[slug];
  if (!sign || !text) notFound();
  const periods = await sunPeriods(sign);
  const f = SIGN_FACTS[sign];

  const [placements, pairs, yearly] = await Promise.all([getTexts("placements"), getTexts("compatibility"), getTexts("yearly-2027")]);
  const related = [
    { href: `/horoscope/${slug}`, label: `${sign} horoscope today` },
    ...(yearly[slug] ? [{ href: `/horoscope/${slug}/2027`, label: yearly[slug].title }] : []),
    ...["Sun", "Moon"].filter((b) => placements[placementSlug(b, sign)]).map((b) => ({ href: `/placements/${placementSlug(b, sign)}`, label: placements[placementSlug(b, sign)].title })),
    ...SIGNS.map((o) => (SIGNS.indexOf(o) < SIGNS.indexOf(sign) ? pairSlug(o, sign) : pairSlug(sign, o)))
      .filter((p) => pairs[p])
      .map((p) => ({ href: `/compatibility/${p}`, label: pairs[p].title })),
  ];

  return (
    <EvergreenArticle
      path={`/signs/${slug}`}
      text={text}
      kicker={`${f.element} · ${f.modality} · ruled by ${f.ruler}`}
      related={related}
      facts={
        <FactsBox title={`When the Sun is in ${sign}, 2026 to 2028`} note="The dates shift by up to a day from year to year, which is why birthdays near a change need the exact time.">
          {periods ? (
            <ul>
              {periods.map((p) => (
                <li key={p.start ?? "start"}>
                  {p.start ? formatEt(p.start) : "1 Jan 2026 or earlier"} to {p.end ? formatEt(p.end) : "after 2028"}
                </li>
              ))}
            </ul>
          ) : (
            <Unavailable />
          )}
        </FactsBox>
      }
    />
  );
}
