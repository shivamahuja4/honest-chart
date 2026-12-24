import { ASPECT_GLYPHS, SIGN_GLYPHS, SIGNS, glyph } from "@/lib/chart";
import { type Active, type Day, type Exact, clock, houseTopic, ord } from "@/lib/transits";

// Today's transits as text and lists, shared by /transits and /my-chart.

const g = (sign: string) => SIGN_GLYPHS[SIGNS.indexOf(sign as (typeof SIGNS)[number])];
const deg = (orb: number) => {
  const minutes = Math.round(orb * 60);
  return `${Math.floor(minutes / 60)}°${String(minutes % 60).padStart(2, "0")}′`;
};

export function MoonToday({ day }: { day: Day }) {
  const { sign_at_start: from, sign_at_end: to, house_at_start: h0, house_at_end: h1 } = day.moon;
  return (
    <>
      <p className="mt-1 text-[1.0625rem]">
        The Moon is in <strong><span aria-hidden="true" className="text-accent">{g(from)} </span>{from}</strong>
        {h0 ? <>, your {ord(h0)} house</> : null}
        {to !== from ? <>, then moves into <strong>{to}</strong>{h1 && h1 !== h0 ? <>, your {ord(h1)} house</> : null}</>
          : h1 && h1 !== h0 ? <>, then your {ord(h1)}</> : null}.
      </p>
      {h0 ? (
        <p className="mt-1 text-[0.9375rem] text-muted">
          Your {ord(h0)} house is about {houseTopic(h0)}{h1 && h1 !== h0 ? <>; your {ord(h1)} is about {houseTopic(h1)}</> : null}.
        </p>
      ) : null}
    </>
  );
}

export function ExactList({ exact }: { exact: Exact[] }) {
  return (
    <ol className="mt-3 divide-y divide-border rounded-2xl border border-border bg-surface">
      {exact.map((e) => (
        <li key={`${e.utc}-${e.transit}-${e.natal}-${e.aspect}`} className="flex gap-4 px-4 py-3">
          <time dateTime={e.utc} className="w-20 shrink-0 tabular-nums text-muted">{clock(e.local_time)}</time>
          <span>
            <span aria-hidden="true" className="text-accent">{glyph(e.transit)}</span> {e.transit}{" "}
            <span aria-hidden="true" className="text-accent">{ASPECT_GLYPHS[e.aspect]}</span> {e.aspect} your{" "}
            <span aria-hidden="true" className="text-accent">{glyph(e.natal)}</span> {e.natal} in {e.natal_sign}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function ActiveList({ active }: { active: Active[] }) {
  return (
    <ul className="mt-3 divide-y divide-border rounded-2xl border border-border bg-surface">
      {active.map((x) => (
        <li key={`${x.transit}-${x.natal}-${x.aspect}`} className="flex flex-wrap items-baseline justify-between gap-x-4 px-4 py-3">
          <span>
            <span aria-hidden="true" className="text-accent">{glyph(x.transit)}</span> {x.transit}{x.retrograde ? " (retrograde)" : ""} in {x.transit_sign}{" "}
            <span aria-hidden="true" className="text-accent">{ASPECT_GLYPHS[x.aspect]}</span> {x.aspect} your {x.natal} in {x.natal_sign}
          </span>
          <span className="text-sm tabular-nums text-muted">orb {deg(x.orb)}, {x.applying ? "building" : "fading"}</span>
        </li>
      ))}
    </ul>
  );
}

export function NoBirthTimeNote() {
  return (
    <p className="mt-2 text-sm text-muted">
      Without a birth time we leave out your birth Moon, rising sign and houses, and the other times are approximate. Add
      your birth time if you can find it.
    </p>
  );
}
