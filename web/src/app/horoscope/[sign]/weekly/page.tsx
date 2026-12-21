import { notFound } from "next/navigation";

import { PeriodHoroscopeView } from "@/components/PeriodHoroscopeView";
import { SIGN_SLUGS, signFromSlug } from "@/lib/horoscope";
import { pageMeta } from "@/lib/meta";

// 12 fixed pages, rebuilt once a day with the "daily" tag.
export function generateStaticParams() {
  return SIGN_SLUGS.map((sign) => ({ sign }));
}

export async function generateMetadata({ params }: PageProps<"/horoscope/[sign]/weekly">) {
  const sign = signFromSlug((await params).sign);
  if (!sign) return {};
  return pageMeta(`/horoscope/${sign.toLowerCase()}/weekly`, `${sign} weekly horoscope`, `This week's ${sign} horoscope from the real sky: every sign change, station and exact aspect from Monday to Sunday, in your solar houses.`);
}

export default async function SignWeekly({ params }: PageProps<"/horoscope/[sign]/weekly">) {
  const sign = signFromSlug((await params).sign);
  if (!sign) notFound();
  return <PeriodHoroscopeView sign={sign} tab="weekly" />;
}
