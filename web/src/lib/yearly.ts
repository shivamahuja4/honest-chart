import { type Almanac, formatDateEt, localDateParts, ord, solarHouse } from "./evergreen";

const YEAR = 2027;
const SLOW = ["Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"];
const INGRESS = ["Mercury", "Venus", "Mars", ...SLOW];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

// One moment of the year for one Sun sign. `key` marks the ones big enough for the box at the top of the page;
// the month-by-month section shows them all. Month and day are US Eastern.
export type YearEvent = { utc: string; month: number; day: string; text: string; key: boolean };

// Every sign change of Mercury to Pluto, station, New or Full Moon and eclipse of the year, each placed in the
// sign's solar houses. An eclipse replaces the New or Full Moon it falls on.
export function yearEvents(a: Almanac, sign: string): YearEvent[] {
  const items: YearEvent[] = [];
  const add = (utc: string | null, text: string, key: boolean) => {
    if (!utc) return;
    const [year, month] = localDateParts(utc);
    if (year === YEAR) items.push({ utc, month, day: formatDateEt(utc).split(",")[0], text, key });
  };
  const at = (s: string) => `${s}, your ${ord(solarHouse(sign, s))} house`;

  for (const e of a.eclipses) add(e.utc, `${cap(e.type)} ${e.kind} eclipse in ${at(e.sign)}`, true);
  for (const l of a.lunations) {
    const eclipsed = a.eclipses.some((e) => Math.abs(Date.parse(e.utc) - Date.parse(l.utc)) < 86_400_000);
    const text = `${l.phase === "new moon" ? "New Moon" : "Full Moon"} in ${at(l.sign)}`;
    if (!eclipsed) add(l.utc, text, l.sign === sign);
  }
  for (const [body, periods] of Object.entries(a.retrogrades))
    for (const r of periods) {
      const until = r.station_direct ? `, until ${formatDateEt(r.station_direct)}` : "";
      if (r.sign_at_retrograde) add(r.station_retrograde, `${body} turns retrograde in ${at(r.sign_at_retrograde)}${until}`, body === "Mercury" || body === "Mars");
      if (r.sign_at_direct) add(r.station_direct, `${body} turns direct in ${at(r.sign_at_direct)}`, false);
    }
  for (const body of INGRESS)
    for (const p of a.sign_periods[body] ?? [])
      add(p.start, `${body} ${p.retrograde_entry ? "moves back into" : "enters"} ${at(p.sign)}`, SLOW.includes(body));
  return items.sort((x, y) => x.utc.localeCompare(y.utc));
}
