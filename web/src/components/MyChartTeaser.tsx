"use client";

import Link from "next/link";

import { useMyChart } from "@/lib/myChart";

// Home page row that leads to My chart. Same shape in both states, so nothing jumps once the browser has been read.
export function MyChartTeaser() {
  const saved = useMyChart();
  return (
    <Link href="/my-chart" className="group flex min-h-28 items-center justify-between gap-4 rounded-2xl border border-accent bg-accent-soft p-5">
      <span>
        <span className="block font-display text-xl font-semibold">{saved ? "Welcome back. Your sky today" : "Save your chart, see your own sky"}</span>
        <span className="mt-1 block text-[0.9375rem] text-muted">
          {saved ? "Today's transits to your chart, and your next 30 days." : "Your transits today and your next 30 days. No sign-up."}
        </span>
      </span>
      <span aria-hidden="true" className="text-2xl text-accent transition group-hover:translate-x-1">→</span>
    </Link>
  );
}
