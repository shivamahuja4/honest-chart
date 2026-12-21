"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import type { NavLink, NavSection } from "@/lib/nav";

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));
const sectionActive = (path: string, s: NavSection) => s.links.some((l) => isActive(path, l.href)) || !!s.featured?.links.some((l) => isActive(path, l.href));

// Scrolls a swipeable row so its current item is on screen (Pisces is off the right edge on a phone).
export function keepActiveInView(el: HTMLElement | null) {
  const active = el?.querySelector<HTMLElement>('[aria-current="page"]');
  if (el && active && (active.offsetLeft + active.offsetWidth > el.clientWidth || active.offsetLeft < el.scrollLeft))
    el.scrollLeft = active.offsetLeft - (el.clientWidth - active.offsetWidth) / 2;
}

// Closes a menu when the page changes, on Escape and on a click outside `root`.
function useDismiss(open: boolean, close: () => void, root: React.RefObject<HTMLElement | null>, onEscape?: () => void) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        close();
        onEscape?.();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) close();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open, close, root, onEscape]);
}

function MenuItem({ link, path, onPick }: { link: NavLink; path: string; onPick: () => void }) {
  const active = isActive(path, link.href);
  return (
    <li>
      <Link
        href={link.href}
        aria-current={active ? "page" : undefined}
        onClick={onPick}
        className={`block rounded-xl px-3 py-2 hover:bg-surface-2 focus-visible:bg-surface-2 ${active ? "bg-accent-soft" : ""}`}
      >
        <span className="font-medium">{link.label}</span>
        {link.hint ? <span className="block text-sm text-muted">{link.hint}</span> : null}
      </Link>
    </li>
  );
}

function FeaturedList({ s, path, onPick }: { s: NavSection; path: string; onPick: () => void }) {
  if (!s.featured?.links.length) return null;
  return (
    <div className="mt-2 border-t border-border pt-2">
      <p className="px-3 py-1 text-xs font-semibold uppercase tracking-wider text-muted">{s.featured.heading}</p>
      <ul className="grid gap-0.5">
        {s.featured.links.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              aria-current={isActive(path, l.href) ? "page" : undefined}
              onClick={onPick}
              className="block rounded-xl px-3 py-2 text-[0.9375rem] leading-snug hover:bg-surface-2 focus-visible:bg-surface-2"
            >
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Desktop: each section is a dropdown in the bar. Opens on hover (with a short grace period so the pointer can
// travel into the panel), on click and from the keyboard; one open at a time.
export function DesktopNav({ sections }: { sections: NavSection[] }) {
  const path = usePathname();
  const [open, setOpen] = useState<string | null>(null);
  const root = useRef<HTMLUListElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const triggers = useRef<Record<string, HTMLButtonElement | null>>({});
  const close = () => setOpen(null);

  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setOpen(null);
  }
  useDismiss(open !== null, close, root, () => open && triggers.current[open]?.focus());

  const hoverOpen = (h: string) => (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(h), open ? 0 : 80);
  };
  const hoverClose = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(null), 200);
  };

  return (
    <ul ref={root} className="flex items-center gap-0.5 text-[0.9375rem]">
      {sections.filter((s) => s.inBar).map((s) => {
        const id = `nav-${s.heading.toLowerCase().replace(/[^a-z]+/g, "-")}`;
        const isOpen = open === s.heading;
        const active = sectionActive(path, s);
        return (
          <li key={s.heading} className="relative" onPointerEnter={hoverOpen(s.heading)} onPointerLeave={hoverClose}>
            <button
              ref={(el) => { triggers.current[s.heading] = el; }}
              type="button"
              aria-expanded={isOpen}
              aria-controls={id}
              onClick={() => setOpen(isOpen ? null : s.heading)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setOpen(s.heading);
                  requestAnimationFrame(() => document.querySelector<HTMLAnchorElement>(`#${id} a`)?.focus());
                }
              }}
              className={`inline-flex min-h-11 items-center gap-1 whitespace-nowrap rounded-full px-3 ${active || isOpen ? "bg-accent-soft font-medium text-text" : "text-muted hover:bg-surface-2 hover:text-text"}`}
            >
              {s.heading}
              <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" className={`transition-transform ${isOpen ? "rotate-180" : ""}`}>
                <path d="M2.5 4.5L6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <div
              id={id}
              hidden={!isOpen}
              className={`absolute top-full z-50 pt-2 ${s.heading === "Blog" ? "right-0 w-96" : "left-0 w-80"}`}
            >
              <div className="rounded-2xl border border-border bg-surface p-2 shadow-lg">
                <ul className="grid gap-0.5">
                  {s.links.map((l) => (
                    <MenuItem key={l.href} link={l} path={path} onPick={close} />
                  ))}
                </ul>
                <FeaturedList s={s} path={path} onPick={close} />
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

// Phones and tablets: the swipeable strip of the most used pages.
export function NavStrip({ links }: { links: NavLink[] }) {
  const path = usePathname();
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

// Phones and tablets: the full menu, every section grouped, behind the Menu button.
export function MobileMenu({ sections }: { sections: NavSection[] }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const close = () => setOpen(false);

  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setOpen(false);
  }
  useDismiss(open, close, root, () => button.current?.focus());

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
          <nav aria-label="All sections" className="mx-auto grid max-w-5xl gap-6 px-4 py-6 sm:grid-cols-2">
            {sections.map((s) => (
              <section key={s.heading}>
                <h2 className="px-3 text-xs font-semibold uppercase tracking-wider text-muted">{s.heading}</h2>
                <ul className="mt-2 grid gap-0.5">
                  {s.links.map((l) => (
                    <MenuItem key={l.href} link={l} path={path} onPick={close} />
                  ))}
                </ul>
                <FeaturedList s={s} path={path} onPick={close} />
              </section>
            ))}
          </nav>
        </div>
      ) : null}
    </div>
  );
}
