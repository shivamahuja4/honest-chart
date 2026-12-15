"use client";

import { useSyncExternalStore } from "react";

import { SIGNS } from "./chart";

// The visitor's own Sun sign, kept only in this browser (localStorage), so the home page can open on their
// horoscope. Nothing is sent to the server.
const KEY = "my-sign";
const EVENT = "my-sign-change";

const read = (): string | null => {
  try {
    const s = localStorage.getItem(KEY);
    return s && (SIGNS as readonly string[]).includes(s) ? s : null;
  } catch {
    return null;
  }
};

export function saveMySign(sign: string | null) {
  try {
    if (sign) localStorage.setItem(KEY, sign);
    else localStorage.removeItem(KEY);
    window.dispatchEvent(new Event(EVENT));
  } catch {
    // Storage blocked (private mode): the picker still works for this visit's links.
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

// undefined while rendering on the server or before hydration, so the first paint matches the static HTML.
export function useMySign(): string | null | undefined {
  return useSyncExternalStore(subscribe, read, () => undefined);
}
