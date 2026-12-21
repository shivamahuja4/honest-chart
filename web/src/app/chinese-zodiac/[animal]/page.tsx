import { notFound } from "next/navigation";

import { EvergreenArticle, FactsBox, Unavailable } from "@/components/Evergreen";
import { CHINESE_ANIMALS, animalFromSlug, getTexts } from "@/lib/evergreen";
import { pageMeta } from "@/lib/meta";
import { getChineseYears } from "@/lib/tools";

// 12 fixed slugs, one per animal; a page exists only once its text is approved in the content repo.
export function generateStaticParams() {
  return CHINESE_ANIMALS.map((a) => ({ animal: a.toLowerCase() }));
}

export async function generateMetadata({ params }: PageProps<"/chinese-zodiac/[animal]">) {
  const slug = (await params).animal;
  const text = (await getTexts("chinese-zodiac"))[slug];
  return text ? pageMeta(`/chinese-zodiac/${slug}`, text.title, text.description) : {};
}

const fmt = (iso: string) => new Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));

export default async function ChineseAnimal({ params }: PageProps<"/chinese-zodiac/[animal]">) {
  const slug = (await params).animal;
  const animal = animalFromSlug(slug);
  const text = (await getTexts("chinese-zodiac"))[slug];
  if (!animal || !text) notFound();
  const years = await getChineseYears();
  const mine = years?.filter((y) => y.animal === animal && y.year >= 1924 && y.year <= 2043);
  return (
    <EvergreenArticle
      path={`/chinese-zodiac/${slug}`}
      text={text}
      kicker={`Chinese zodiac: the ${animal}`}
      crumbs={[{ href: "/chinese-zodiac", label: "Chinese zodiac" }, { href: `/chinese-zodiac/${slug}`, label: animal }]}
      related={[{ href: "/calculators/chinese-zodiac", label: "Find your animal from your exact birthday" }]}
      facts={
        <FactsBox title={`Years of the ${animal}, 1924 to 2043`}>
          {mine ? (
            <ul>
              {mine.map((y) => (
                <li key={y.year}>{y.element} {animal}: {fmt(y.starts)} to {fmt(y.ends)}</li>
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
