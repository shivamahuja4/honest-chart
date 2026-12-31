import { OG_SIZE, ogImage } from "@/lib/ogImage";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "3D birth sky by Stars Explained";

export default function Image() {
  return ogImage("3D birth sky", "The sky you were born under", "Look around in 3D, then fold it into your chart");
}
