import { notFound } from "next/navigation";

import { HoroscopeView } from "@/components/HoroscopeView";
import { SIGN_SLUGS, signFromSlug } from "@/lib/horoscope";
import { pageMeta } from "@/lib/meta";

export function generateStaticParams() {
  return SIGN_SLUGS.map((sign) => ({ sign }));
}

export async function generateMetadata({ params }: PageProps<"/horoscope/[sign]">) {
  const sign = signFromSlug((await params).sign);
  if (!sign) return {};
  return pageMeta(
    `/horoscope/${sign.toLowerCase()}`,
    `${sign} horoscope today`,
    `Today's ${sign} horoscope, written from the real sky: where the Moon is in your chart and the exact time of every planetary event, in US Eastern time.`,
  );
}

export default async function SignToday({ params }: PageProps<"/horoscope/[sign]">) {
  const sign = signFromSlug((await params).sign);
  if (!sign) notFound();
  return <HoroscopeView sign={sign} offset={0} />;
}
