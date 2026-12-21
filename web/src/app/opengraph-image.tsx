import { OG_SIZE, ogImage } from "@/lib/ogImage";
import { SITE } from "@/lib/site";

export const alt = `${SITE.name}: free, accurate birth charts`;
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return ogImage(SITE.name, "Free, accurate birth charts", "Calculated carefully, explained like a friend.");
}
