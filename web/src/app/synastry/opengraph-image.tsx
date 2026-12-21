import { OG_SIZE, ogImage } from "@/lib/ogImage";

export const alt = "Free synastry chart: compare two birth charts";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return ogImage("Synastry chart", "Compare two birth charts", "Every aspect between you, free");
}
