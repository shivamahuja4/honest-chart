"use client";

import { useEffect, useState } from "react";

import { decodeResult } from "@/lib/sharedResult";

// Shown when someone opens a shared result link (#r&k=...&v=...): what they shared, and an invitation to find yours.
export function SharedResult() {
  const [shared, setShared] = useState<ReturnType<typeof decodeResult>>(null);
  useEffect(() => {
    const read = () => setShared(decodeResult(window.location.hash));
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  if (!shared) return null;
  return (
    <p role="status" className="mt-6 rounded-2xl border border-border bg-accent-soft p-4 text-[1.0625rem]">
      Someone shared their {shared.label}: <strong>{shared.value}</strong>. Enter your details below to find yours.
    </p>
  );
}
