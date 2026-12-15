import { SITEMAPS } from "@/lib/pages";
import { sitemapIndex } from "@/lib/sitemapXml";

// Sitemap index: one child sitemap per page set, each with real modified dates.
export function GET() {
  return sitemapIndex(
    SITEMAPS.map((s) => ({ path: s.path, updated: s.pages.map((p) => p.updated).filter(Boolean).sort().at(-1)! })),
  );
}
