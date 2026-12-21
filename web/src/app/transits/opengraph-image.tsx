import { OG_SIZE, ogImage } from "@/lib/ogImage";

export const alt = "Your personal transits today";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return ogImage("Your transits today", "Today's sky, against your chart", "Exact times, your houses, free");
}
