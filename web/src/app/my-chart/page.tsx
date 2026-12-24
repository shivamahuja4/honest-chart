import type { Metadata } from "next";

import { MyChart } from "@/components/MyChart";
import { readingLinks } from "@/lib/evergreen";
import { pageMeta } from "@/lib/meta";

// A personal page: the same empty shell for everyone until the browser fills it in, so it stays out of search engines
// and the sitemaps. Links on it are still followed.
export const metadata: Metadata = {
  ...pageMeta("/my-chart", "My chart", "Your saved birth chart, today's transits to it and your next 30 days. Free, no sign-up, kept on your device."),
  robots: { index: false, follow: true },
};

export default async function MyChartPage() {
  const links = await readingLinks();
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">My chart</h1>
      <p className="mt-3 text-lg text-muted">Your own chart, what the sky is doing to it today, and what&apos;s coming up.</p>
      <div className="mt-8"><MyChart links={links} /></div>
    </div>
  );
}
