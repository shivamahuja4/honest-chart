import Link from "next/link";

import { SIGN_GLYPHS, SIGNS } from "@/lib/chart";
import { formatTime } from "@/lib/sky";
import type { MoonCalendar } from "@/lib/tools";

// The Moon as seen from the northern hemisphere: lit on the right while waxing, on the left while waning.
// Drawn from the Sun-Moon elongation: the terminator is half an ellipse whose width is r·|cos(elongation)|.
export function MoonIcon({ elongation, size = 48, label }: { elongation: number; size?: number; label?: string }) {
  const r = 50;
  const e = ((elongation % 360) + 360) % 360;
  const k = Math.cos((e * Math.PI) / 180); // 1 at new, -1 at full
  const waxing = e < 180;
  const rx = Math.abs(k) * r;
  // Lit limb: the right half while waxing, the left half while waning.
  const limbSweep = waxing ? 1 : 0;
  // Terminator bulges towards the lit side for a crescent (k > 0) and away from it for a gibbous (k < 0).
  const termSweep = waxing === k > 0 ? 0 : 1;
  const d = `M50 0 A${r} ${r} 0 0 ${limbSweep} 50 100 A${rx} ${r} 0 0 ${termSweep} 50 0 Z`;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <circle cx="50" cy="50" r="49" fill="var(--surface-2)" stroke="var(--border)" strokeWidth="2" />
      <path d={d} fill="var(--accent)" />
    </svg>
  );
}

const signGlyph = (sign: string) => SIGN_GLYPHS[SIGNS.indexOf(sign as (typeof SIGNS)[number])];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const PHASE_LABEL: Record<string, string> = { "new moon": "New Moon", "first quarter": "First quarter", "full moon": "Full Moon", "last quarter": "Last quarter" };

// A month as a calendar grid (wide screens) that collapses to a list on phones.
export function MoonCalendarView({ cal, today }: { cal: MoonCalendar; today?: string }) {
  const firstWeekday = new Date(`${cal.days[0].date}T12:00:00Z`).getUTCDay();
  const phaseByDate = new Map(cal.phases.map((p) => [p.local.slice(0, 10), p]));
  return (
    <div>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-7">
        {WEEKDAYS.map((w) => (
          <li key={w} aria-hidden="true" className="hidden text-center text-sm font-semibold text-muted sm:block">{w}</li>
        ))}
        {Array.from({ length: firstWeekday }, (_, i) => (
          <li key={`pad-${i}`} aria-hidden="true" className="hidden sm:block" />
        ))}
        {cal.days.map((d) => {
          const p = phaseByDate.get(d.date);
          const isToday = d.date === today;
          const day = Number(d.date.slice(8));
          return (
            <li
              key={d.date}
              aria-current={isToday ? "date" : undefined}
              className={`flex items-center gap-3 rounded-xl border p-2 sm:flex-col sm:gap-1 sm:text-center ${isToday ? "border-accent bg-accent-soft" : "border-border bg-surface"}`}
            >
              <span className="w-16 shrink-0 text-sm font-semibold sm:w-auto">
                <span className="sm:hidden">{WEEKDAYS[new Date(`${d.date}T12:00:00Z`).getUTCDay()]} </span>
                {day}
              </span>
              <MoonIcon elongation={d.elongation} size={32} />
              <span className="text-sm leading-tight">
                {p ? <strong className="block">{PHASE_LABEL[p.phase]} {formatTime(p)}</strong> : <span className="block capitalize">{d.phase}</span>}
                <span className="text-muted">{Math.round(d.illumination_pct)}% · <span aria-hidden="true">{signGlyph(d.sign_at_noon)}</span> {d.sign_at_noon}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-sm text-muted">
        Light and sign at noon US Eastern time. Main phases at their exact minute. <Link href="/how-we-calculate" className="underline">How we calculate</Link>
      </p>
    </div>
  );
}
