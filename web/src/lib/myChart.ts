"use client";

import { useSyncExternalStore } from "react";

import type { ChartInput } from "./chart";

// The visitor's own birth details, kept only in this browser (localStorage) and only if they tick
// "Remember on this device" on the transits page. Never sent anywhere except inside a chart request's POST body.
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

export function saveMyChart(v: SavedChart | null) {
  try {
    if (v) localStorage.setItem(KEY, JSON.stringify(v));
    else localStorage.removeItem(KEY);
    window.dispatchEvent(new Event(EVENT));
  } catch {
    /* storage blocked: works for this visit only */
  }
}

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
