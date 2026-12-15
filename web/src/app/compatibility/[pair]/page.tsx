import { notFound } from "next/navigation";

import { EvergreenArticle, FactsBox } from "@/components/Evergreen";
import { SIGN_FACTS } from "@/lib/chart";
import { COMPATIBILITY_PAIRS, SIGN_DISTANCE, getTexts, pairFromSlug, pairSlug, signDistance, signSlug } from "@/lib/evergreen";
import { pageMeta } from "@/lib/meta";

export function generateStaticParams() {
  return COMPATIBILITY_PAIRS.map(([a, b]) => ({ pair: pairSlug(a, b) }));
}

export async function generateMetadata({ params }: PageProps<"/compatibility/[pair]">) {
  const slug = (await params).pair;
  const text = (await getTexts("compatibility"))[slug];
  return text ? pageMeta(`/compatibility/${slug}`, text.title, text.description) : {};
}

export default async function Compatibility({ params }: PageProps<"/compatibility/[pair]">) {
  const slug = (await params).pair;
  const pair = pairFromSlug(slug);
  const text = (await getTexts("compatibility"))[slug];
  if (!pair || !text) notFound();
  const [a, b] = pair;
  const signs = await getTexts("signs");
  const related = [a, b]
    .filter((s, i, all) => all.indexOf(s) === i && signs[signSlug(s)])
    .map((s) => ({ href: `/signs/${signSlug(s)}`, label: signs[signSlug(s)].title }));

  return (
    <EvergreenArticle
      path={`/compatibility/${slug}`}
      text={text}
      related={related}
      facts={
        <FactsBox title={`${a} and ${b} at a glance`} note="Sun signs only: a real match reads both whole charts." times={false}>
          <table>
            <thead>
              <tr><th scope="col"></th><th scope="col">{a}</th>{a !== b ? <th scope="col">{b}</th> : null}</tr>
            </thead>
            <tbody>
              {(["element", "modality", "ruler"] as const).map((k) => (
                <tr key={k}>
                  <th scope="row">{k[0].toUpperCase() + k.slice(1)}</th>
                  <td>{SIGN_FACTS[a][k]}</td>
                  {a !== b ? <td>{SIGN_FACTS[b][k]}</td> : null}
                </tr>
              ))}
            </tbody>
          </table>
          <p>In the zodiac, {a === b ? `two ${a} Suns are the same sign` : `${a} and ${b} are ${SIGN_DISTANCE[signDistance(a, b)]}`}.</p>
        </FactsBox>
      }
    />
  );
}
