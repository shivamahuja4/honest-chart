import { blogSitemapPages } from "@/lib/blog";
import { urlset } from "@/lib/sitemapXml";

export async function GET() {
  return urlset(await blogSitemapPages());
}
