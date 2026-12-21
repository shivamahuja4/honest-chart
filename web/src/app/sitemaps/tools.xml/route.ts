import { TOOL_PAGES } from "@/lib/pages";
import { urlset } from "@/lib/sitemapXml";

export function GET() {
  return urlset(TOOL_PAGES);
}
