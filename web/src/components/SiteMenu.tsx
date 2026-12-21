"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import type { NavLink, NavSection } from "@/lib/nav";

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));

// Scrolls a swipeable row so its current item is on screen (Pisces is off the right edge on a phone).
export function keepActiveInView(el: HTMLElement | null) {
  const active = el?.querySelector<HTMLElement>('[aria-current="page"]');
  if (el && active && (active.offsetLeft + active.offsetWidth > el.clientWidth || active.offsetLeft < el.scrollLeft))
    el.scrollLeft = active.offsetLeft - (el.clientWidth - active.offsetWidth) / 2;
}

// The main links with the current section highlighted. "bar" sits in the desktop header; "strip" is the
// swipeable row under the logo on phones.
export function NavLinks({ links, variant }: { links: NavLink[]; variant: "bar" | "strip" }) {
  const path = usePathname();
  if (variant === "bar")
    return (
      <ul className="flex items-center gap-0.5 text-[0.9375rem]">
        {links.map((l) => {
          const active = isActive(path, l.href);
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-3 ${active ? "bg-accent-soft font-medium text-text" : "text-muted hover:bg-surface-2 hover:text-text"}`}
              >
                {l.label}
              </Link>
            </li>
          );
        })}
      </ul>
    );
  return (
    <ul ref={keepActiveInView} className="flex gap-2 overflow-x-auto px-4 pb-2.5 text-[0.9375rem] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {links.map((l) => {
        const active = isActive(path, l.href);
        return (
          <li key={l.href} className="shrink-0">
            <Link
              href={l.href}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-10 items-center whitespace-nowrap rounded-full border px-3.5 ${active ? "border-accent bg-accent-soft font-medium text-text" : "border-border text-muted hover:text-text"}`}
            >
              {l.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

// The full menu: every section of the site, grouped. Closes on a link tap, Escape or a click outside.
export function SiteMenu({ sections }: { sections: NavSection[] }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  // Close whenever the page changes.
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  return (
    <div ref={root}>
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls="site-menu"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-3.5 text-[0.9375rem] font-medium hover:bg-surface-2"
      >
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
        Menu
      </button>
      {open ? (
        <div id="site-menu" className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-border bg-surface shadow-lg">
          <nav aria-label="All sections" className="mx-auto grid max-w-5xl gap-6 px-4 py-6 sm:grid-cols-2 lg:grid-cols-4">
            {sections.map((s) => (
              <section key={s.heading}>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">{s.heading}</h2>
                <ul className="mt-2 grid gap-1">
                  {s.links.map((l) => {
                    const active = isActive(path, l.href);
                    return (
                      <li key={l.href}>
                        <Link
                          href={l.href}
                          aria-current={active ? "page" : undefined}
                          onClick={() => setOpen(false)}
                          className={`block rounded-xl px-3 py-2 hover:bg-surface-2 ${active ? "bg-accent-soft" : ""}`}
                        >
                          <span className="font-medium">{l.label}</span>
                          {l.hint ? <span className="block text-sm text-muted">{l.hint}</span> : null}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </nav>
        </div>
      ) : null}
    </div>
  );
}
