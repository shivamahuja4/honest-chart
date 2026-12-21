import { BLOG_SITEMAP, blogSitemapPages } from "@/lib/blog";
import { EVERGREEN_SITEMAPS, evergreenSitemapPages } from "@/lib/evergreen";
import { SITEMAPS } from "@/lib/pages";
import { sitemapIndex } from "@/lib/sitemapXml";

const latest = (pages: { updated: string }[]) => pages.map((p) => p.updated).filter(Boolean).sort().at(-1)!;

// Sitemap index: one child sitemap per page set, each with real modified dates. Evergreen sets and the blog appear only
// once at least one of their texts is approved.
export async function GET() {
  const evergreen = await Promise.all([
    ...EVERGREEN_SITEMAPS.map(async (m) => ({ path: m.path, pages: await evergreenSitemapPages(m.sets) })),
    blogSitemapPages().then((pages) => ({ path: BLOG_SITEMAP, pages })),
  ]);
  return sitemapIndex(
    [...SITEMAPS, ...evergreen.filter((m) => m.pages.length)].map((s) => ({ path: s.path, updated: latest(s.pages) })),
  );
}
