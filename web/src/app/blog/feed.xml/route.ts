import { getPosts } from "@/lib/blog";
import { SITE, absoluteUrl } from "@/lib/site";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// RSS for feed readers and aggregators: the 30 newest approved posts.
export async function GET() {
  const posts = (await getPosts()).slice(0, 30);
  const items = posts
    .map((p) => `    <item><title>${esc(p.title)}</title><link>${absoluteUrl(`/blog/${p.slug}`)}</link><guid>${absoluteUrl(`/blog/${p.slug}`)}</guid><pubDate>${new Date(`${p.published}T12:00:00Z`).toUTCString()}</pubDate><description>${esc(p.description)}</description></item>`)
    .join("\n");
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${esc(SITE.name)} blog</title>
    <link>${absoluteUrl("/blog")}</link>
    <description>${esc(SITE.tagline)}</description>
    <language>en</language>
${items}
  </channel>
</rss>`;
  return new Response(body, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
