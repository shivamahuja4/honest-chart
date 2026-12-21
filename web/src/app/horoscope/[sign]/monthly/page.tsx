import { notFound } from "next/navigation";

import { PeriodHoroscopeView } from "@/components/PeriodHoroscopeView";
import { SIGN_SLUGS, signFromSlug } from "@/lib/horoscope";
import { pageMeta } from "@/lib/meta";

// 12 fixed pages, rebuilt once a day with the "daily" tag.
export function generateStaticParams() {
  return SIGN_SLUGS.map((sign) => ({ sign }));
}

export async function generateMetadata({ params }: PageProps<"/horoscope/[sign]/monthly">) {
  const sign = signFromSlug((await params).sign);
  if (!sign) return {};
  return pageMeta(`/horoscope/${sign.toLowerCase()}/monthly`, `${sign} monthly horoscope`, `This month's ${sign} horoscope, written from the real sky: new and full Moons, planets changing sign and turning, all in your solar houses.`);
}

export default async function SignMonthly({ params }: PageProps<"/horoscope/[sign]/monthly">) {
  const sign = signFromSlug((await params).sign);
  if (!sign) notFound();
  return <PeriodHoroscopeView sign={sign} tab="monthly" />;
}
