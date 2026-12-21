"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { SIGN_GLYPHS, SIGNS } from "@/lib/chart";
import { useMySign } from "@/lib/mySign";

const select = "min-h-12 w-full rounded-xl border border-border bg-surface px-3 text-base";

// Two signs in, one page out: opens the written pair page. `live` lists the pair slugs with approved texts.
export function CompatibilityPicker({ live }: { live: string[] }) {
  const router = useRouter();
  const mine = useMySign();
  const [a, setA] = useState<string>("");
  const [b, setB] = useState<string>("");
  const first = a || mine || "";
  const [x, y] = [first, b].sort((p, q) => SIGNS.indexOf(p as (typeof SIGNS)[number]) - SIGNS.indexOf(q as (typeof SIGNS)[number]));
  const slug = first && b ? `${x.toLowerCase()}-and-${y.toLowerCase()}` : "";
  const ready = slug && live.includes(slug);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) router.push(`/compatibility/${slug}`);
      }}
      className="grid gap-3 sm:grid-cols-[1fr_auto_1fr_auto] sm:items-end"
    >
      <label className="grid gap-1 text-sm font-medium">
        Your sign
        <select value={first} onChange={(e) => setA(e.target.value)} className={select}>
          <option value="">Choose a sign</option>
          {SIGNS.map((s, i) => (
            <option key={s} value={s}>{SIGN_GLYPHS[i]} {s}</option>
          ))}
        </select>
      </label>
      <span aria-hidden="true" className="hidden pb-3 text-center text-xl text-accent sm:block">♥</span>
      <label className="grid gap-1 text-sm font-medium">
        Their sign
        <select value={b} onChange={(e) => setB(e.target.value)} className={select}>
          <option value="">Choose a sign</option>
          {SIGNS.map((s, i) => (
            <option key={s} value={s}>{SIGN_GLYPHS[i]} {s}</option>
          ))}
        </select>
      </label>
      <button
        type="submit"
        disabled={!ready}
        className="min-h-12 rounded-full bg-accent px-5 font-medium text-accent-text hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
      >
        See the match
      </button>
      {slug && !ready ? <p className="text-sm text-muted sm:col-span-4" role="status">That pair is still being written. Try another, or browse all pairs.</p> : null}
    </form>
  );
}
