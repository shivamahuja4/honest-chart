"use client";

import { useSyncExternalStore } from "react";

import type { ChartInput } from "./chart";

// The visitor's own birth details, kept only in this browser (localStorage) and only when they choose to: "Save my
// chart" on My chart or under a chart result, or "Remember on this device" on the transits page. Never sent anywhere
// except inside a chart request's POST body.
const KEY = "my-chart";
const EVENT = "my-chart-change";
export type SavedChart = { input: ChartInput; place: string };

let cache: { raw: string | null; value: SavedChart | null } = { raw: null, value: null };
const read = (): SavedChart | null => {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === cache.raw) return cache.value;
    let value: SavedChart | null = null;
    if (raw) {
      const v = JSON.parse(raw) as SavedChart;
      if (v?.input && /^\d{4}-\d{2}-\d{2}$/.test(v.input.date) && typeof v.input.latitude === "number") value = v;
    }
    cache = { raw, value };
    return value;
  } catch {
    return null;
  }
};

/** False when the browser refuses to store it (private mode, storage blocked): it then works for this visit only. */
export function saveMyChart(v: SavedChart | null): boolean {
  try {
    if (v) localStorage.setItem(KEY, JSON.stringify(v));
    else localStorage.removeItem(KEY);
    window.dispatchEvent(new Event(EVENT));
    return true;
  } catch {
    return false;
  }
}

export const sameBirth = (a: ChartInput, b: ChartInput) =>
  a.date === b.date && (a.time ?? null) === (b.time ?? null) && a.timezone === b.timezone && a.latitude === b.latitude && a.longitude === b.longitude
  && a.house_system === b.house_system && a.node === b.node && (a.ambiguous ?? "earlier") === (b.ambiguous ?? "earlier");

const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
};

// undefined until hydrated, so the server HTML and the first client paint match.
export function useMyChart(): SavedChart | null | undefined {
  return useSyncExternalStore(subscribe, read, () => undefined);
}
