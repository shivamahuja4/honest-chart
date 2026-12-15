import Link from "next/link";

import { ASPECT_GLYPHS, type Chart, glyph } from "@/lib/chart";

// Placements, houses and aspects as text tables: the accessible version of the wheel, and easy to check.

const th = "px-2.5 py-2 text-left font-semibold text-muted";
const td = "px-2.5 py-2 border-t border-border";

// `links` maps "Body|Sign" to an approved placement page; other placements stay plain text.
export function ChartTables({ chart, links = {} }: { chart: Chart; links?: Record<string, string> }) {
  return (
    <div className="grid gap-8">
      <section aria-labelledby="placements-h">
        <h2 id="placements-h" className="font-display text-xl font-semibold">Placements</h2>
        <div className="mt-3 overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-[0.9375rem]">
            <thead>
              <tr>
                <th className={th}>Body</th>
                <th className={th}>Position</th>
                {chart.houses ? <th className={th}>House</th> : null}
              </tr>
            </thead>
            <tbody>
              {chart.angles
                ? (
                    [
                      ["Ascendant", chart.angles.ascendant.display],
                      ["Midheaven", chart.angles.midheaven.display],
                    ] as const
                  ).map(([name, display]) => (
                    <tr key={name}>
                      <td className={td}>{name}</td>
                      <td className={`${td} tabular-nums`}>{display}</td>
                      <td className={td}>{name === "Ascendant" ? 1 : 10}</td>
                    </tr>
                  ))
                : null}
              {chart.bodies.map((b) => (
                <tr key={b.name}>
                  <td className={td}>
                    <span aria-hidden="true" className="inline-block w-6 text-accent">{glyph(b.name)}</span>
                    {links[`${b.name}|${b.sign}`] ? (
                      <Link href={links[`${b.name}|${b.sign}`]} className="underline">{b.name}</Link>
                    ) : (
                      b.name
                    )}
                  </td>
                  <td className={`${td} tabular-nums`}>
                    {b.display}
                    {b.retrograde ? <abbr title="retrograde" className="ml-1 text-muted no-underline">Rx</abbr> : null}
                  </td>
                  {chart.houses ? <td className={td}>{b.house}</td> : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {chart.houses ? (
        <section aria-labelledby="houses-h">
          <h2 id="houses-h" className="font-display text-xl font-semibold">House cusps</h2>
          <p className="mt-1 text-sm text-muted">
            {chart.houses.used === chart.houses.requested
              ? `House system: ${chart.houses.used.replace("_", " ")}.`
              : `${chart.houses.requested.replace("_", " ")} houses can't be drawn this far from the equator, so these are ${chart.houses.used} houses.`}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-x-6 rounded-xl border border-border bg-surface px-2.5 py-1 text-[0.9375rem] sm:grid-cols-3">
            {chart.houses.cusps.map((c) => (
              <p key={c.house} className="flex justify-between gap-2 border-b border-border py-2 tabular-nums last:border-0">
                <span className="text-muted">{c.house}</span>
                <span>{c.display}</span>
              </p>
            ))}
          </div>
        </section>
      ) : null}

      <section aria-labelledby="aspects-h">
        <h2 id="aspects-h" className="font-display text-xl font-semibold">Aspects</h2>
        <p className="mt-1 text-sm text-muted">Orbs: 8° with the Sun or Moon, 6° otherwise. Tightest first.</p>
        <div className="mt-3 overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-[0.9375rem]">
            <thead>
              <tr>
                <th className={th}>Aspect</th>
                <th className={th}>Orb</th>
              </tr>
            </thead>
            <tbody>
              {[...chart.aspects]
                .sort((x, y) => x.orb - y.orb)
                .map((a) => (
                  <tr key={`${a.a}-${a.aspect}-${a.b}`}>
                    <td className={td}>
                      {a.a} <span aria-hidden="true" className="text-accent">{ASPECT_GLYPHS[a.aspect]}</span> {a.aspect} {a.b}
                    </td>
                    <td className={`${td} whitespace-nowrap tabular-nums`}>
                      {a.orb.toFixed(1)}° {a.applying ? "applying" : "separating"}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
