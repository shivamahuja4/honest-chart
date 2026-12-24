import { BIRTHDAY_INDEXED_PAGES } from "@/lib/pages";
import { urlset } from "@/lib/sitemapXml";

export function GET() {
  return urlset(BIRTHDAY_INDEXED_PAGES);
}
