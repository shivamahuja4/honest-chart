import { notFound } from "next/navigation";

import { EvergreenArticle } from "@/components/Evergreen";
import { LIFE_PATH_NUMBERS, getTexts } from "@/lib/evergreen";
import { pageMeta } from "@/lib/meta";

// 12 fixed slugs (1 to 9, 11, 22, 33); a page exists only once its text is approved in the content repo.
export function generateStaticParams() {
  return LIFE_PATH_NUMBERS.map((number) => ({ number }));
}

export async function generateMetadata({ params }: PageProps<"/life-path-number/[number]">) {
  const n = (await params).number;
  const text = (await getTexts("life-path"))[n];
  return text ? pageMeta(`/life-path-number/${n}`, text.title, text.description) : {};
}

export default async function LifePathNumber({ params }: PageProps<"/life-path-number/[number]">) {
  const n = (await params).number;
  const text = (await getTexts("life-path"))[n];
  if (!LIFE_PATH_NUMBERS.includes(n) || !text) notFound();
  return (
    <EvergreenArticle
      path={`/life-path-number/${n}`}
      text={text}
      kicker={["11", "22", "33"].includes(n) ? `Life path ${n}: a master number` : `Life path ${n}`}
      crumbs={[{ href: "/life-path-number", label: "Life path numbers" }, { href: `/life-path-number/${n}`, label: n }]}
      related={[{ href: "/calculators/life-path-number", label: "Work out your life path number, with the steps shown" }]}
    />
  );
}
