import { blogSitemapPages } from "./blog";
import { EVERGREEN_SITEMAPS, evergreenSitemapPages } from "./evergreen";
import { BIRTHDAY_INDEXED_PAGES, HOROSCOPE_PAGES, STATIC_PAGES, TOOL_PAGES } from "./pages";
import { INDEXABLE, SITE, absoluteUrl } from "./site";

// IndexNow tells Bing, Yandex, Seznam and Naver (and through them some AI answer engines) that a URL changed.
// No account: the key is public by design and proves we own the host because web/public/<key>.txt serves it.
export const INDEXNOW_KEY = "0611b37f549d9284c950ca97fb0e6e9c";

// The URLs that change today: the daily pages, plus fixed pages, evergreen pages and blog posts added or updated
// since yesterday (fixed pages by their `updated` date in pages.ts).
export async function changedUrls(today: string): Promise<string[]> {
  const yesterday = new Date(Date.parse(today) - 86_400_000).toISOString().slice(0, 10);
  const fixed = [...STATIC_PAGES, ...HOROSCOPE_PAGES, ...TOOL_PAGES, ...BIRTHDAY_INDEXED_PAGES];
  const daily = ["/today", ...fixed.filter((p) => !p.updated || p.updated >= yesterday).map((p) => p.path)];
  const evergreen = (await Promise.all([...EVERGREEN_SITEMAPS.map((m) => evergreenSitemapPages(m.sets)), blogSitemapPages()]))
    .flat()
    .filter((p) => p.updated >= yesterday)
    .map((p) => p.path);
  return [...new Set([...daily, ...evergreen])].map(absoluteUrl);
}

// One POST for up to 10,000 URLs. Does nothing until the site is indexable on its real domain.
export async function pingIndexNow(urls: string[]): Promise<{ sent: number; status: number | null }> {
  if (!INDEXABLE || !urls.length) return { sent: 0, status: null };
  const r = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: new URL(SITE.url).host, key: INDEXNOW_KEY, urlList: urls.slice(0, 10_000) }),
  });
  return { sent: urls.length, status: r.status };
}
