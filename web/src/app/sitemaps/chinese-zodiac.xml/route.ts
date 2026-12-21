import { EVERGREEN_SITEMAPS, evergreenSitemapPages } from "@/lib/evergreen";
import { urlset } from "@/lib/sitemapXml";

export async function GET() {
  return urlset(await evergreenSitemapPages(EVERGREEN_SITEMAPS.find((m) => m.path === "/sitemaps/chinese-zodiac.xml")!.sets));
}
