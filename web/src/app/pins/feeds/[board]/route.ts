import { PIN_BOARDS, getPublishedPins, type PinBoard } from "@/lib/pins";
import { SITE, absoluteUrl } from "@/lib/site";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function generateStaticParams() {
  return Object.keys(PIN_BOARDS).map((b) => ({ board: `${b}.xml` }));
}

// One RSS feed per Pinterest board. Pinterest turns every picture it finds in an item into a pin, so each item names
// its picture exactly once.
export async function GET(_: Request, { params }: { params: Promise<{ board: string }> }) {
  const file = (await params).board;
  const board = file.replace(/\.xml$/, "") as PinBoard;
  if (!file.endsWith(".xml") || !Object.hasOwn(PIN_BOARDS, board)) return new Response("Not found", { status: 404 });
  const items = (await getPublishedPins(board))
    .map((p) => `    <item><title>${esc(p.title)}</title><link>${absoluteUrl(p.link)}</link><guid isPermaLink="false">pin:${p.slug}</guid><pubDate>${new Date(`${p.publish}T12:00:00Z`).toUTCString()}</pubDate><description>${esc(p.description)}</description><media:content url="${absoluteUrl(`/pins/${p.slug}.png`)}" medium="image" type="image/png" width="1000" height="1500" /></item>`)
    .join("\n");
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>${esc(`${PIN_BOARDS[board]} | ${SITE.name}`)}</title>
    <link>${absoluteUrl("/")}</link>
    <description>${esc(SITE.tagline)}</description>
    <language>en</language>
${items}
  </channel>
</rss>`;
  return new Response(body, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "X-Robots-Tag": "noindex" } });
}
