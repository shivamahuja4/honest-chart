"use client";

import { saveMySign, useMySign } from "@/lib/mySign";

// "Make Leo my sign": the home page then opens on this sign's readings. Stored only in this browser.
export function SaveMySign({ sign }: { sign: string }) {
  const mine = useMySign();
  if (mine === undefined) return null;
  if (mine === sign)
    return (
      <span className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-accent-soft px-4 text-[0.9375rem] font-medium">
        <span aria-hidden="true" className="text-accent">★</span> Your sign
      </span>
    );
  return (
    <button
      type="button"
      onClick={() => saveMySign(sign)}
      className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border px-4 text-[0.9375rem] font-medium hover:bg-surface-2"
    >
      <span aria-hidden="true" className="text-accent">☆</span> Make {sign} my sign
    </button>
  );
}
