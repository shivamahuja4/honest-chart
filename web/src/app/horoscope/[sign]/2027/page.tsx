import { notFound } from "next/navigation";

import { EvergreenArticle, FactsBox, Unavailable } from "@/components/Evergreen";
import { SIGN_FACTS, SIGNS } from "@/lib/chart";
import { type Almanac, formatDateEt, formatEt, getAlmanac, getTexts, ord, signFromSlug, signSlug, solarHouse } from "@/lib/evergreen";
import { pageMeta } from "@/lib/meta";

export function generateStaticParams() {
  return SIGNS.map((s) => ({ sign: signSlug(s) }));
}

export async function generateMetadata({ params }: PageProps<"/horoscope/[sign]/2027">) {
  const slug = (await params).sign;
  const text = (await getTexts("yearly-2027"))[slug];
  return text ? pageMeta(`/horoscope/${slug}/2027`, text.title, text.description) : {};
}

const in2027 = (utc: string | null) => !!utc && formatDateEt(utc).endsWith("2027");
const SLOW = ["Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"];

// The year's big moments for one Sun sign, each placed in its solar house.
function yearEvents(a: Almanac, sign: string) {
  const items: { utc: string; text: string }[] = [];
  const h = (s: string) => `your ${ord(solarHouse(sign, s))} house`;
  for (const e of a.eclipses.filter((x) => in2027(x.utc)))
    items.push({ utc: e.utc, text: `${e.type[0].toUpperCase()}${e.type.slice(1)} ${e.kind} eclipse in ${e.sign}, ${h(e.sign)}` });
  for (const r of (a.retrogrades.Mercury ?? []).filter((x) => in2027(x.station_retrograde)))
    items.push({ utc: r.station_retrograde!, text: `Mercury turns retrograde in ${r.sign_at_retrograde}, ${h(r.sign_at_retrograde!)}, until ${r.station_direct ? formatDateEt(r.station_direct) : "after 2028"}` });
  for (const body of SLOW)
    for (const p of (a.sign_periods[body] ?? []).filter((x) => in2027(x.start)))
      items.push({ utc: p.start!, text: `${body} ${p.retrograde_entry ? "moves back into" : "enters"} ${p.sign}, ${h(p.sign)}` });
  for (const l of a.lunations.filter((x) => in2027(x.utc) && x.sign === sign))
    items.push({ utc: l.utc, text: `${l.phase === "new moon" ? "New Moon" : "Full Moon"} in ${sign}, your 1st house` });
  return items.sort((x, y) => x.utc.localeCompare(y.utc));
}

export default async function Yearly({ params }: PageProps<"/horoscope/[sign]/2027">) {
  const slug = (await params).sign;
  const sign = signFromSlug(slug);
  const text = (await getTexts("yearly-2027"))[slug];
  if (!sign || !text) notFound();
  let items: { utc: string; text: string }[] | null = null;
  try {
    items = yearEvents(await getAlmanac(), sign);
  } catch (e) {
    console.error("Almanac unavailable", e);
  }
  const signs = await getTexts("signs");
  const f = SIGN_FACTS[sign];
  const related = [
    { href: `/horoscope/${slug}`, label: `${sign} horoscope today` },
    ...(signs[slug] ? [{ href: `/signs/${slug}`, label: signs[slug].title }] : []),
  ];

  return (
    <EvergreenArticle
      path={`/horoscope/${slug}/2027`}
      text={text}
      kicker={`${f.element} · ${f.modality} · ruled by ${f.ruler}`}
      related={related}
      facts={
        <FactsBox title={`${sign} in 2027: the dates`} note={`Houses counted from ${sign} as your 1st house (solar houses).`}>
          {items ? (
            <ul>
              {items.map((i) => (
                <li key={i.utc + i.text}>
                  <strong>{formatEt(i.utc)}</strong>: {i.text}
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
