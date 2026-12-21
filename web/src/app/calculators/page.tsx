import Link from "next/link";

import { Breadcrumbs } from "@/components/Breadcrumbs";
import { pageMeta } from "@/lib/meta";
import { CALCULATORS } from "@/lib/tools";

export const metadata = pageMeta(
  "/calculators",
  "Free astrology calculators: rising sign, Moon sign and more",
  "Free, accurate astrology calculators: rising sign, Moon sign, Big Three, Venus and Mars signs, North Node, Chiron, Lilith, Saturn return, plus life path and Chinese zodiac.",
);

export default function CalculatorsHub() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Breadcrumbs trail={[{ href: "/calculators", label: "Calculators" }]} />
      <h1 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">Free astrology calculators</h1>
      <p className="mt-3 text-lg text-muted">Each one does a single job well, with the same Swiss Ephemeris maths as our full birth chart. Nothing you type is stored.</p>
      <ul className="mt-8 grid gap-3 sm:grid-cols-2">
        <li>
          <Link href="/birth-chart" className="block rounded-2xl border border-accent bg-accent-soft p-4 hover:opacity-90">
            <span className="font-semibold">Full birth chart</span>
            <span className="mt-1 block text-[0.9375rem] text-muted">Every placement, house and aspect, with a chart wheel.</span>
          </Link>
        </li>
        {CALCULATORS.map((c) => (
          <li key={c.slug}>
            <Link href={`/calculators/${c.slug}`} className="block h-full rounded-2xl border border-border bg-surface p-4 hover:bg-surface-2">
              <span className="font-semibold">{c.name}</span>
              <span className="mt-1 block text-[0.9375rem] text-muted">{c.lead.split(". ")[0]}.</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-8 text-[0.9375rem]">
        Looking for the sky right now? <Link href="/moon" className="text-accent underline">Moon phase today</Link> and{" "}
        <Link href="/retrograde" className="text-accent underline">retrograde planets</Link>.
      </p>
    </div>
  );
}
