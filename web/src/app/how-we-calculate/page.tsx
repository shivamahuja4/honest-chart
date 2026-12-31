import Link from "next/link";

import { pageMeta } from "@/lib/meta";
import { Prose } from "@/components/Prose";
import { SITE } from "@/lib/site";

export const metadata = pageMeta(
  "/how-we-calculate",
  "How we calculate your chart",
  "The zodiac, house system, nodes, orbs and ephemeris behind every Stars Explained reading, and how we test them against NASA data.",
);

// Mirrors docs/CALCULATIONS.md in the repository. Change both together.
const SETTINGS = [
  ["Zodiac", "Tropical", "Signs start at the March equinox, the standard in Western astrology."],
  ["House system", "Placidus", "The long-standing Western default. You can switch to Whole Sign, Koch, Equal or Porphyry."],
  ["Far north or south", "Porphyry", "Placidus and Koch cannot be calculated near the polar circles, so we switch and tell you."],
  ["Lunar node", "True Node", "Mean Node is available. The South Node is exactly opposite the North Node."],
  ["Lilith", "Black Moon Lilith (mean)", "The mean lunar apogee."],
  ["Chiron", "Included", "From the Swiss Ephemeris asteroid file."],
  ["Part of Fortune", "Day and night formula", "Day charts: Ascendant + Moon − Sun. Night charts: Ascendant + Sun − Moon."],
];

export default function HowWeCalculate() {
  return (
    <Prose adSlot="calc-sidebar">
      <h1>How we calculate your chart</h1>
      <p className="lead">
        Different astrology apps often show different charts for the same birth. Usually that is because they use
        different settings, not because one is broken. Here are ours, and how we check them.
      </p>

      <h2>Our settings</h2>
      <table>
        <thead>
          <tr><th scope="col">Setting</th><th scope="col">Our default</th><th scope="col">Why</th></tr>
        </thead>
        <tbody>
          {SETTINGS.map(([s, d, w]) => (
            <tr key={s}><td>{s}</td><td>{d}</td><td>{w}</td></tr>
          ))}
        </tbody>
      </table>

      <h2>Aspects and orbs</h2>
      <p>
        We show the five major aspects: conjunction (0°), sextile (60°), square (90°), trine (120°) and opposition
        (180°). An aspect counts when it is within 8° if the Sun or Moon is involved, and within 6° otherwise.
        We also say whether an aspect is applying (getting closer to exact) or separating.
      </p>

      <h2>Where the positions come from</h2>
      <p>
        Planet positions come from the Swiss Ephemeris by Astrodienst, a high-precision ephemeris based on NASA
        JPL data, for dates from 1800 to 2399. If its data files were ever missing, our engine stops with an error
        rather than quietly using a less precise method.
      </p>
      <p>
        Every time we change the code, an automatic test compares our results with NASA JPL&apos;s DE421 ephemeris at
        150 random moments between 1901 and 2049. In our latest run the Moon agreed within 1.5 arc-seconds and every
        other planet within 0.3 arc-seconds. That is far finer than the whole arc-minutes we display.
      </p>

      <h2>The 3D birth sky</h2>
      <p>
        The <Link href="/birth-sky">3D birth sky</Link> uses the same positions as your chart, plus how high each planet
        stood at your birthplace. We check those heights against DE421 too, and they agree within a hundredth of a degree. Positions are as seen from the
        Earth&apos;s centre, as in every birth chart, so from the ground the Moon can sit up to one degree lower. Planet sizes and scenery are artwork.
      </p>

      <h2>Your birth time</h2>
      <ul>
        <li>We read your birth time as the clock time where you were born, using that place&apos;s historical time zone and daylight-saving rules.</li>
        <li>If the clocks went back that night and your time happened twice, we ask which one you mean instead of guessing.</li>
        <li>If you don&apos;t know your birth time, we leave out your rising sign and houses, which depend on it. If the Moon changed sign that day, we show both possible Moon signs.</li>
      </ul>

      <h2>Check our work</h2>
      <p>
        Our calculation code is public under the AGPL-3.0 licence. You can read it, run the tests yourself, or tell
        us if you find a difference: <a href={SITE.sourceUrl}>source code on GitHub</a>.
      </p>
    </Prose>
  );
}
