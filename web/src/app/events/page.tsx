import { notFound } from "next/navigation";

import { Hub } from "@/components/Evergreen";
import { formatDateEt, getAlmanac, getTexts, skyEvents } from "@/lib/evergreen";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta("/events", "Full Moons, eclipses and Mercury retrograde, 2026 to 2028", "Exact dates and times of every full Moon, eclipse and Mercury retrograde from 2026 to 2028, and what each means for your sign.");

export default async function EventsHub() {
  const texts = await getTexts("events");
  if (!Object.keys(texts).length) notFound();
  const events = skyEvents(await getAlmanac()).filter((e) => texts[e.slug]);
  if (!events.length) notFound();
  const years = ["2026", "2027", "2028"];
  return (
    <Hub
      path="/events"
      title="Full Moons, eclipses and Mercury retrograde"
      lead="Every date worked out from the real sky, 2026 to 2028."
      groups={years.map((y) => ({
        heading: y,
        links: events.filter((e) => formatDateEt(e.utc).endsWith(y)).map((e) => ({ href: `/events/${e.slug}`, label: `${formatDateEt(e.utc)}: ${texts[e.slug].title}` })),
      }))}
    />
  );
}
