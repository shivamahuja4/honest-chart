import { notFound } from "next/navigation";

import { EvergreenArticle, FactsBox, Unavailable } from "@/components/Evergreen";
import { SIGNS } from "@/lib/chart";
import { type SkyEvent, formatDegree, formatEt, getAlmanac, getTexts, ord, skyEvents, solarHouse } from "@/lib/evergreen";
import { pageMeta } from "@/lib/meta";

// Needs the engine almanac at build time. A production build stops if it can't be reached, rather than dropping
// pages. A preview build may run against a production engine that doesn't serve the almanac yet (an engine change
// still in review), so it logs the error and builds one placeholder that answers 404.
export async function generateStaticParams() {
  try {
    return skyEvents(await getAlmanac()).map((e) => ({ event: e.slug }));
  } catch (e) {
    if (process.env.VERCEL_ENV === "production") throw e;
    console.error("Almanac unavailable at build: event pages not prerendered", e);
    return [{ event: "unavailable" }];
  }
}

export async function generateMetadata({ params }: PageProps<"/events/[event]">) {
  const slug = (await params).event;
  const text = (await getTexts("events"))[slug];
  return text ? pageMeta(`/events/${slug}`, text.title, text.description) : {};
}

function EventFacts({ e }: { e: SkyEvent }) {
  let sign: string;
  let rows: [string, string][];
  if (e.kind === "full-moon") {
    sign = e.lunation.sign;
    rows = [["Exact", formatEt(e.utc)], ["Moon", `${formatDegree(e.lunation.degree)} ${sign}`]];
  } else if (e.kind === "eclipse") {
    sign = e.eclipse.sign;
    rows = [["Type", `${e.eclipse.type} ${e.eclipse.kind} eclipse`], ["Greatest eclipse", formatEt(e.utc)],
      [e.eclipse.kind === "solar" ? "Sun and Moon" : "Moon", `${formatDegree(e.eclipse.degree)} ${sign}`]];
  } else {
    const r = e.retrograde;
    sign = r.sign_at_retrograde!;
    rows = [["Turns retrograde", `${formatEt(r.station_retrograde!)} at ${formatDegree(r.degree_at_retrograde!)} ${r.sign_at_retrograde}`],
      ["Turns direct", r.station_direct ? `${formatEt(r.station_direct)} at ${formatDegree(r.degree_at_direct!)} ${r.sign_at_direct}` : "after 2028"]];
  }
  return (
    <FactsBox title="The dates" note="Houses are solar houses: your Sun sign counted as the 1st house.">
      <table>
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>
          ))}
        </tbody>
      </table>
      <table>
        <thead><tr><th scope="col">Your Sun sign</th><th scope="col">Where it falls</th></tr></thead>
        <tbody>
          {SIGNS.map((s) => (
            <tr key={s}><td>{s}</td><td>Your {ord(solarHouse(s, sign))} house</td></tr>
          ))}
        </tbody>
      </table>
    </FactsBox>
  );
}

export default async function EventPage({ params }: PageProps<"/events/[event]">) {
  const slug = (await params).event;
  const text = (await getTexts("events"))[slug];
  if (!text) notFound();
  let events: SkyEvent[] | null = null;
  try {
    events = skyEvents(await getAlmanac());
  } catch (e) {
    console.error("Almanac unavailable", e);
  }
  const event = events?.find((x) => x.slug === slug);
  if (events && !event) notFound();
  const related = events
    ? events.filter((x) => x.kind === event!.kind && x.slug !== slug && text && x.utc > event!.utc).slice(0, 3)
    : [];
  const approved = await getTexts("events");

  return (
    <EvergreenArticle
      path={`/events/${slug}`}
      text={text}
      kicker={event ? event.title : undefined}
      related={related.filter((x) => approved[x.slug]).map((x) => ({ href: `/events/${x.slug}`, label: approved[x.slug].title }))}
      facts={event ? <EventFacts e={event} /> : <Unavailable />}
    />
  );
}
