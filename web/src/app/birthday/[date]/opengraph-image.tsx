import { birthdayFromSlug, birthdayYears, summarize } from "@/lib/birthdays";
import { getAlmanac } from "@/lib/evergreen";
import { OG_SIZE, ogImage } from "@/lib/ogImage";

export const alt = "Zodiac sign for this birthday";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ date: string }> }) {
  const b = birthdayFromSlug((await params).date);
  if (!b) return ogImage("Birthdays", "Zodiac sign by birthday");
  const s = summarize(birthdayYears(await getAlmanac(), b));
  return ogImage(`${b.label} birthday`, s.signs.join(" or "), s.cusp ? "A cusp day: the exact minute inside" : "Decan, element and birthstone");
}
