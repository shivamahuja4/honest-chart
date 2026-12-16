import Link from "next/link";

import { Prose } from "@/components/Prose";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta("/terms", "Terms of use", "The terms for using Stars Explained.");

export default function Terms() {
  return (
    <Prose>
      <h1>Terms of use</h1>
      <p className="lead">Last updated 15 December 2026.</p>

      <h2>What the site is for</h2>
      <p>
        Stars Explained offers astrology for self-reflection and entertainment. Nothing here is medical, psychological,
        legal, financial or relationship advice, and no reading predicts what will happen to you. For decisions that
        matter, please talk to a qualified professional.
      </p>

      <h2>Accuracy</h2>
      <p>
        We work hard to calculate charts correctly and explain our methods on{" "}
        <Link href="/how-we-calculate">How we calculate</Link>. The results depend on the birth details you enter,
        and we cannot guarantee they are free of errors.
      </p>

      <h2>Using the site</h2>
      <ul>
        <li>You must be at least 13 years old to use the site.</li>
        <li>Only enter someone else&apos;s birth details if you have a good reason to and they would not mind.</li>
        <li>Do not scrape the site in bulk, overload it, or use it for anything unlawful.</li>
      </ul>

      <h2>Content and code</h2>
      <p>
        Our calculation code is open source under the GNU Affero General Public License v3.0. Our written readings,
        horoscopes and design are ours; please do not copy them in bulk.
      </p>

      <h2>Changes</h2>
      <p>We may update these terms. The date at the top shows when they last changed.</p>
    </Prose>
  );
}
