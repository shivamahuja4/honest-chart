import { notFound } from "next/navigation";

import { Hub } from "@/components/Evergreen";
import { PLACEMENT_BODIES, PLACEMENTS, getTexts, placementSlug } from "@/lib/evergreen";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta("/placements", "Planets in signs", "What each planet means in each zodiac sign, from the Sun and Moon to Chiron, the North Node and Lilith.");

export default async function PlacementsHub() {
  const texts = await getTexts("placements");
  const groups = PLACEMENT_BODIES.map((body) => ({
    heading: body,
    links: PLACEMENTS.filter(([b, s]) => b === body && texts[placementSlug(b, s)]).map(([b, s]) => ({ href: `/placements/${placementSlug(b, s)}`, label: texts[placementSlug(b, s)].title })),
  }));
  if (!groups.some((g) => g.links.length)) notFound();
  return <Hub path="/placements" title="Planets in signs" lead="Find a placement from your birth chart." groups={groups} />;
}
