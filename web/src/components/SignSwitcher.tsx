"use client";

import Link from "next/link";

import { SIGN_GLYPHS, SIGNS } from "@/lib/chart";

import { keepActiveInView } from "./SiteMenu";

// Jump straight to another sign on the same kind of page (today, tomorrow, weekly...), without going back to the index.
export function SignSwitcher({ current, suffix = "" }: { current: string; suffix?: string }) {
  return (
    <nav aria-label="Other signs" className="-mx-4 mb-6">
      <ul ref={keepActiveInView} className="flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:thin]">
        {SIGNS.map((s, i) => {
          const active = s === current;
          return (
            <li key={s} className="shrink-0">
              <Link
                href={`/horoscope/${s.toLowerCase()}${suffix}`}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 min-w-11 flex-col items-center justify-center rounded-xl border px-2 py-1 text-xs ${active ? "border-accent bg-accent-soft font-semibold text-text" : "border-border text-muted hover:bg-surface-2 hover:text-text"}`}
              >
                <span aria-hidden="true" className="text-lg leading-none text-accent">{SIGN_GLYPHS[i]}</span>
                <span className="mt-0.5">{s}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
