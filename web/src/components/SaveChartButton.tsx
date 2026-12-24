"use client";

import Link from "next/link";
import { useState } from "react";

import { type SavedChart, sameBirth, saveMyChart, useMyChart } from "@/lib/myChart";

// Under a chart result: keep this chart on the device. People also look up friends and partners, so a chart that is
// already saved is only replaced when the button says so.
export function SaveChartButton({ chart }: { chart: SavedChart }) {
  const saved = useMyChart();
  const [failed, setFailed] = useState(false);
  if (saved === undefined) return null;
  const isSaved = !!saved && sameBirth(saved.input, chart.input);
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-accent bg-accent-soft p-4">
      <p role="status" className="min-w-48 flex-1 text-[0.9375rem]">
        {failed ? "Your browser isn't letting us save here. Private mode or blocked storage is the usual reason."
          : isSaved ? "Saved on this device. My chart shows its transits today and what's coming up."
          : saved ? "You already have a chart saved on this device."
          : "Is this your chart? Save it on this device to see its transits each day. No sign-up."}
      </p>
      {isSaved ? (
        <Link href="/my-chart" className="inline-flex min-h-11 items-center rounded-full bg-accent px-5 font-medium text-accent-text hover:opacity-90">Open My chart</Link>
      ) : (
        <button type="button" onClick={() => setFailed(!saveMyChart(chart))}
          className={`min-h-11 rounded-full px-5 font-medium ${saved ? "border border-border bg-surface hover:bg-surface-2" : "bg-accent text-accent-text hover:opacity-90"}`}>
          {saved ? "Replace it with this one" : "Save as my chart"}
        </button>
      )}
    </div>
  );
}
