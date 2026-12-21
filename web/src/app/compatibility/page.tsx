import { notFound } from "next/navigation";

import { CompatibilityPicker } from "@/components/CompatibilityPicker";
import { Hub } from "@/components/Evergreen";
import { SIGNS } from "@/lib/chart";
import { COMPATIBILITY_PAIRS, getTexts, pairSlug } from "@/lib/evergreen";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta("/compatibility", "Zodiac sign compatibility", "How every pair of Sun signs tends to get along, written honestly: strengths, friction and what helps.");

export default async function CompatibilityHub() {
  const texts = await getTexts("compatibility");
  const groups = SIGNS.map((s) => ({
    heading: s,
    links: COMPATIBILITY_PAIRS.filter(([a, b]) => a === s && texts[pairSlug(a, b)]).map(([a, b]) => ({ href: `/compatibility/${pairSlug(a, b)}`, label: texts[pairSlug(a, b)].title })),
  }));
  if (!groups.some((g) => g.links.length)) notFound();
  return (
    <Hub
      path="/compatibility"
      title="Zodiac sign compatibility"
      lead="Sun-sign pairs, read as a starting point. A real match compares both whole charts."
      groups={groups}
      intro={
        <div className="mt-6 rounded-2xl border border-border bg-surface p-5">
          <CompatibilityPicker live={Object.keys(texts)} />
        </div>
      }
    />
  );
}
