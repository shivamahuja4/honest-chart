import { notFound } from "next/navigation";

import { Hub } from "@/components/Evergreen";
import { SIGNS } from "@/lib/chart";
import { getTexts, signSlug } from "@/lib/evergreen";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta("/signs", "The 12 zodiac signs", "A plain-spoken guide to each zodiac sign, with the real dates the Sun is in it, plus 2027 yearly horoscopes.");

export default async function SignsHub() {
  const [signs, yearly] = await Promise.all([getTexts("signs"), getTexts("yearly-2027")]);
  const guides = SIGNS.map(signSlug).filter((s) => signs[s]).map((s) => ({ href: `/signs/${s}`, label: signs[s].title }));
  const years = SIGNS.map(signSlug).filter((s) => yearly[s]).map((s) => ({ href: `/horoscope/${s}/2027`, label: yearly[s].title }));
  if (!guides.length && !years.length) notFound();
  return <Hub path="/signs" title="The 12 zodiac signs" lead="What each sign is like, and when the Sun is really in it."
    groups={[{ heading: "Sign guides", links: guides }, { heading: "2027 yearly horoscopes", links: years }]} />;
}
