import { notFound } from "next/navigation";

import { PeriodHoroscopeView } from "@/components/PeriodHoroscopeView";
import { SIGN_SLUGS, signFromSlug } from "@/lib/horoscope";
import { pageMeta } from "@/lib/meta";

// 12 fixed pages, rebuilt once a day with the "daily" tag.
export function generateStaticParams() {
  return SIGN_SLUGS.map((sign) => ({ sign }));
}

export async function generateMetadata({ params }: PageProps<"/horoscope/[sign]/love">) {
  const sign = signFromSlug((await params).sign);
  if (!sign) return {};
  return pageMeta(`/horoscope/${sign.toLowerCase()}/love`, `${sign} love horoscope this week`, `This week's ${sign} love horoscope: what Venus, Mars and your 5th and 7th houses are doing, with the exact time of each event.`);
}

export default async function SignLove({ params }: PageProps<"/horoscope/[sign]/love">) {
  const sign = signFromSlug((await params).sign);
  if (!sign) notFound();
  return <PeriodHoroscopeView sign={sign} tab="love" />;
}
