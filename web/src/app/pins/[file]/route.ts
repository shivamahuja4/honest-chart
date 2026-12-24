import { pinImage } from "@/lib/pinImage";
import { getPins, pinDatesFor } from "@/lib/pins";

// One picture per approved pin, drawn on the first request (Pinterest fetches each one about once) and then kept by the
// CDN for 30 days. Anything else is a 404.
export async function generateStaticParams() {
  const pins = await getPins();
  // Next needs at least one entry to check the route at build time; this one answers 404.
  return pins.length ? pins.map((p) => ({ file: `${p.slug}.png` })) : [{ file: "none.png" }];
}

export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const pin = file.endsWith(".png") ? (await getPins()).find((p) => `${p.slug}.png` === file) : undefined;
  if (!pin) return new Response("Not found", { status: 404 });
  const png = await pinImage(pin, await pinDatesFor(pin));
  return new Response(png, { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400, s-maxage=2592000" } });
}
