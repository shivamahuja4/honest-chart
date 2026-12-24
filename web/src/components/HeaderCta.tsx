"use client";

import Link from "next/link";

import { useMyChart } from "@/lib/myChart";

// Desktop header button: a new visitor is offered a birth chart, a returning one goes straight to theirs.
export function HeaderCta() {
  const saved = useMyChart();
  return (
    <Link
      href={saved ? "/my-chart" : "/birth-chart"}
      className="hidden min-h-11 min-w-36 items-center justify-center whitespace-nowrap rounded-full bg-accent px-4 text-[0.9375rem] font-medium text-accent-text hover:opacity-90 lg:inline-flex"
    >
      {saved ? "My chart" : "Free birth chart"}
    </Link>
  );
}
