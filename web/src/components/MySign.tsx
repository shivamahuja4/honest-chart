"use client";

import Link from "next/link";

import { SIGN_GLYPHS, SIGNS } from "@/lib/chart";
import { saveMySign, useMySign } from "@/lib/mySign";

const pill = "inline-flex min-h-11 items-center rounded-full border border-border px-4 text-[0.9375rem] font-medium hover:bg-surface-2";

// Home page block: pick your sign once, then the home page opens on your readings every visit.
// `guides` and `yearly` list the sign slugs whose texts are approved, so only live pages are linked.
export function MySign({ guides, yearly }: { guides: string[]; yearly: string[] }) {
  const sign = useMySign();
  if (sign === undefined) return <div className="min-h-40" aria-hidden="true" />;

  if (!sign) {
    return (
      <div>
        <h2 className="font-display text-xl font-semibold">Pick your sign</h2>
        <p className="mt-1 text-[0.9375rem] text-muted">We&apos;ll remember it on this device and open on your horoscope next time.</p>
        <ul className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
          {SIGNS.map((s, i) => (
            <li key={s}>
              <button type="button" onClick={() => saveMySign(s)} className={`${pill} w-full justify-center px-2`}>
                <span aria-hidden="true" className="mr-1.5 text-accent">{SIGN_GLYPHS[i]}</span>
                {s}
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-muted">
          Not sure? <Link href="/birth-chart" className="underline">Find your Sun, Moon and rising sign</Link>.
        </p>
      </div>
    );
  }

  const slug = sign.toLowerCase();
  const links = [
    { href: `/horoscope/${slug}`, label: "Today" },
    { href: `/horoscope/${slug}/tomorrow`, label: "Tomorrow" },
    ...(yearly.includes(slug) ? [{ href: `/horoscope/${slug}/2027`, label: "2027" }] : []),
    ...(guides.includes(slug) ? [{ href: `/signs/${slug}`, label: `About ${sign}` }] : []),
  ];
  return (
    <div>
      <h2 className="font-display text-xl font-semibold">
        <span aria-hidden="true" className="mr-2 text-accent">{SIGN_GLYPHS[SIGNS.indexOf(sign as (typeof SIGNS)[number])]}</span>
        Your {sign} horoscope
      </h2>
      <ul className="mt-4 flex flex-wrap gap-2">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className={pill}>{l.label}</Link>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => saveMySign(null)} className="mt-3 min-h-11 text-sm text-muted underline">
        Not {sign}? Change sign
      </button>
    </div>
  );
}
