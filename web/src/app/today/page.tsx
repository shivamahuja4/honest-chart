import Link from "next/link";

import { JsonLd } from "@/components/JsonLd";
import { SkyView } from "@/components/SkyView";
import { SIGN_GLYPHS, SIGNS, glyph } from "@/lib/chart";
import { pageMeta } from "@/lib/meta";
import { absoluteUrl } from "@/lib/site";
import { SKY_TZ_LABEL, dayEvents, formatLongDate, formatTime, getTodaysSky } from "@/lib/sky";

export const metadata = pageMeta(
  "/today",
  "Today's sky: Moon sign, phase and planet positions",
  "Where the Moon and planets are today, with the exact times of every sign change, aspect and station in US Eastern time. Calculated with the Swiss Ephemeris.",
);

const signGlyph = (sign: string) => SIGN_GLYPHS[SIGNS.indexOf(sign as (typeof SIGNS)[number])];

export default async function TodayPage() {
  const sky = await getTodaysSky();
  if (!sky) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="font-display text-3xl font-semibold">Today&apos;s sky</h1>
        <p className="mt-3 text-lg text-muted" role="status">
          Today&apos;s positions are being calculated. Please check back in a minute.
        </p>
      </div>
    );
  }
  const events = dayEvents(sky);
  const moonIngress = sky.ingresses.find((i) => i.body === "Moon");
  const longDate = formatLongDate(sky.date);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: `Today's sky, ${longDate}`,
          url: absoluteUrl("/today"),
          dateModified: sky.date,
        }}
      />
      <p className="text-sm text-muted">{longDate}</p>
      <h1 className="mt-1 font-display text-3xl font-semibold leading-tight sm:text-4xl">Today&apos;s sky</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">
        The real positions of the Moon and planets today, and the exact time of everything that happens, in US Eastern
        time.
      </p>

      <section aria-labelledby="over-h" className="mt-8">
        <h2 id="over-h" className="font-display text-2xl font-semibold">Look up: the sky over you</h2>
        <p className="mt-1 mb-4 text-[0.9375rem] text-muted">
          Where each planet really is right now, above or below your horizon. Press Play to watch the next two days
          of rising and setting, or drag the slider.
        </p>
        <SkyView />
      </section>

      <section aria-labelledby="moon-h" className="mt-8 rounded-2xl border border-border bg-surface p-5">
        <h2 id="moon-h" className="font-display text-xl font-semibold">The Moon</h2>
        <p className="mt-2 text-[1.0625rem]">
          {moonIngress ? (
            <>
              The Moon starts the day in {sky.moon.sign_at_start} and moves into{" "}
              <strong>
                <span aria-hidden="true" className="text-accent">{signGlyph(sky.moon.sign_at_end)} </span>
                {sky.moon.sign_at_end}
              </strong>{" "}
              at {formatTime(moonIngress)}.
            </>
          ) : (
            <>
              The Moon is in{" "}
              <strong>
                <span aria-hidden="true" className="text-accent">{signGlyph(sky.moon.sign_at_start)} </span>
                {sky.moon.sign_at_start}
              </strong>{" "}
              all day.
            </>
          )}{" "}
          At noon it is a {sky.moon.phase_at_noon}, {Math.round(sky.moon.illumination_pct_at_noon)}% lit.
        </p>
      </section>

      <section aria-labelledby="events-h" className="mt-8">
        <h2 id="events-h" className="font-display text-xl font-semibold">What happens today</h2>
        {events.length ? (
          <ol className="mt-3 divide-y divide-border rounded-2xl border border-border bg-surface">
            {events.map((e) => (
              <li key={`${e.kind}-${e.time.utc}-${e.text}`} className="flex gap-4 px-4 py-3">
                <time dateTime={e.time.utc} className="w-24 shrink-0 tabular-nums text-muted">
                  {formatTime(e.time).replace(` ${SKY_TZ_LABEL}`, "")}
                </time>
                <span>{e.text}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-3 text-muted">A quiet day: no planet changes sign and no major aspect is exact.</p>
        )}
        <p className="mt-2 text-sm text-muted">
          Times are US Eastern ({SKY_TZ_LABEL}). Aspects listed are the moments they are exact. Major aspects only:
          conjunction, sextile, square, trine and opposition.
        </p>
      </section>

      <section aria-labelledby="positions-h" className="mt-8">
        <h2 id="positions-h" className="font-display text-xl font-semibold">Planet positions at noon {SKY_TZ_LABEL}</h2>
        <div className="mt-3 overflow-x-auto rounded-2xl border border-border bg-surface">
          <table className="w-full text-[0.9375rem]">
            <thead>
              <tr>
                <th className="px-3 py-2 text-left font-semibold text-muted">Planet</th>
                <th className="px-3 py-2 text-left font-semibold text-muted">Position</th>
              </tr>
            </thead>
            <tbody>
              {sky.noon_positions.map((p) => (
                <tr key={p.name}>
                  <td className="border-t border-border px-3 py-2">
                    <span aria-hidden="true" className="inline-block w-6 text-accent">{glyph(p.name)}</span>
                    {p.name}
                  </td>
                  <td className="border-t border-border px-3 py-2 tabular-nums">
                    {p.display}
                    {p.retrograde ? <span className="ml-1 text-muted">retrograde</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <p className="mt-8 text-[0.9375rem]">
        Want to see how today&apos;s sky touches your own chart?{" "}
        <Link href="/birth-chart" className="text-accent underline">Get your birth chart</Link>. Curious about the
        maths? <Link href="/how-we-calculate" className="text-accent underline">How we calculate</Link>.
      </p>
    </div>
  );
}
