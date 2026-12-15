import { notFound } from "next/navigation";

import { HoroscopeView } from "@/components/HoroscopeView";
import { SIGN_SLUGS, signFromSlug } from "@/lib/horoscope";
import { pageMeta } from "@/lib/meta";

export function generateStaticParams() {
  return SIGN_SLUGS.map((sign) => ({ sign }));
}

export async function generateMetadata({ params }: PageProps<"/horoscope/[sign]/tomorrow">) {
  const sign = signFromSlug((await params).sign);
  if (!sign) return {};
  return pageMeta(
    `/horoscope/${sign.toLowerCase()}/tomorrow`,
    `${sign} horoscope tomorrow`,
    `Tomorrow's ${sign} horoscope from the real sky: the Moon's house, sign changes, aspects and their exact times in US Eastern time.`,
  );
}

export default async function SignTomorrow({ params }: PageProps<"/horoscope/[sign]/tomorrow">) {
  const sign = signFromSlug((await params).sign);
  if (!sign) notFound();
  return <HoroscopeView sign={sign} offset={1} />;
}
