import { notFound } from "next/navigation";

import { EvergreenArticle, FactsBox, Unavailable } from "@/components/Evergreen";
import { SIGN_FACTS } from "@/lib/chart";
import { PLACEMENTS, type Period, formatEt, getAlmanac, getTexts, placementFromSlug, placementSlug, signSlug } from "@/lib/evergreen";
import { pageMeta } from "@/lib/meta";

export function generateStaticParams() {
  return PLACEMENTS.map(([b, s]) => ({ placement: placementSlug(b, s) }));
}

export async function generateMetadata({ params }: PageProps<"/placements/[placement]">) {
  const slug = (await params).placement;
  const text = (await getTexts("placements"))[slug];
  return text ? pageMeta(`/placements/${slug}`, text.title, text.description) : {};
}

// The almanac lists sign periods for the Sun and Mercury to Pluto. The Moon changes sign every two to three
// days, so its page lists none; Chiron, the Node and Lilith are not in the almanac.
const DATED = ["Sun", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"];

async function periods(body: string, sign: string): Promise<Period[] | null> {
  try {
    return ((await getAlmanac()).sign_periods[body] ?? []).filter((p) => p.sign === sign);
  } catch (e) {
    console.error("Almanac unavailable", e);
    return null;
  }
}

export default async function Placement({ params }: PageProps<"/placements/[placement]">) {
  const slug = (await params).placement;
  const placement = placementFromSlug(slug);
  const text = (await getTexts("placements"))[slug];
  if (!placement || !text) notFound();
  const [body, sign] = placement;
  const f = SIGN_FACTS[sign];
  const list = DATED.includes(body) ? await periods(body, sign) : undefined;
  const signs = await getTexts("signs");
  const related = signs[signSlug(sign)] ? [{ href: `/signs/${signSlug(sign)}`, label: signs[signSlug(sign)].title }] : [];
  related.push({ href: "/birth-chart", label: `Find where ${body} is in your birth chart` });

  return (
    <EvergreenArticle
      path={`/placements/${slug}`}
      text={text}
      kicker={`${sign}: ${f.element} · ${f.modality} · ruled by ${f.ruler}`}
      related={related}
      facts={
        list === undefined ? null : (
          <FactsBox title={`When ${body} is in ${sign}, 2026 to 2028`}>
            {list === null ? (
              <Unavailable />
            ) : list.length ? (
              <ul>
                {list.map((p) => (
                  <li key={p.start ?? "start"}>
                    {p.start ? formatEt(p.start) : "1 Jan 2026 or earlier"} to {p.end ? formatEt(p.end) : "after 2028"}
                    {p.retrograde_entry ? " (moving back in, retrograde)" : ""}
                  </li>
                ))}
              </ul>
            ) : (
              <p>{body} does not enter {sign} between 2026 and 2028.</p>
            )}
          </FactsBox>
        )
      }
    />
  );
}
