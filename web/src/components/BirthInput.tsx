"use client";

import { useEffect, useId, useState } from "react";

import type { ChartInput, City } from "@/lib/chart";

// One person's birth details (date, time or "don't know", place), for tools that need more than the full chart
// form: synastry (two people) and personal transits. It reports a complete ChartInput, or null while incomplete.
// City search goes through the cached GET /api/engine/cities; birth data itself only ever leaves in a POST body.

const field = "mt-1 block min-h-11 w-full rounded-xl border border-border bg-surface px-3 text-text";
export const cityLabel = (c: City) =>
  [c.name, c.admin1 && !/^\d+$/.test(c.admin1) ? c.admin1 : "", c.country].filter(Boolean).join(", ");

export type BirthValue = { input: ChartInput; place: string } | null;

export function BirthInput({ legend, initial, onChange }: {
  legend: string;
  initial?: { input: ChartInput; place: string } | null;
  onChange: (v: BirthValue) => void;
}) {
  const ids = { date: useId(), time: useId(), city: useId(), list: useId() };
  const [date, setDate] = useState(initial?.input.date ?? "");
  const [time, setTime] = useState(initial?.input.time ?? "");
  const [timeUnknown, setTimeUnknown] = useState(initial ? !initial.input.time : false);
  const [query, setQuery] = useState(initial?.place ?? "");
  const [city, setCity] = useState<City | null>(
    initial ? { name: initial.place, country: "", admin1: "", lat: initial.input.latitude, lon: initial.input.longitude, timezone: initial.input.timezone } : null,
  );
  const [cities, setCities] = useState<City[]>([]);
  const [active, setActive] = useState(-1);

  useEffect(() => {
    if (city || query.trim().length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/engine/cities?q=${encodeURIComponent(query.trim())}&limit=8`, { signal: ctrl.signal });
        if (r.ok) {
          setCities((await r.json()).results ?? []);
          setActive(-1);
        }
      } catch {
        /* aborted or offline */
      }
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [query, city]);

  useEffect(() => {
    const complete = /^\d{4}-\d{2}-\d{2}$/.test(date) && (timeUnknown || /^\d{2}:\d{2}$/.test(time)) && city;
    onChange(
      complete
        ? {
            // Editing a saved chart keeps its house system and node, and which of two repeated clock hours it was.
            input: { date, time: timeUnknown ? null : time, timezone: city.timezone, latitude: city.lat, longitude: city.lon,
              house_system: initial?.input.house_system ?? "placidus", node: initial?.input.node ?? "true",
              ...(initial?.input.ambiguous && initial.input.date === date && initial.input.time === time && initial.input.timezone === city.timezone
                ? { ambiguous: initial.input.ambiguous } : {}) },
            place: query,
          }
        : null,
    );
    // onChange is a stable setter from the parent
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, time, timeUnknown, city]);

  function pick(c: City) {
    setCity(c);
    setQuery(cityLabel(c));
    setCities([]);
  }

  return (
    <fieldset className="grid gap-4 rounded-2xl border border-border bg-surface p-5 sm:grid-cols-2">
      <legend className="px-1 font-display text-lg font-semibold">{legend}</legend>
      <div>
        <label htmlFor={ids.date} className="text-[0.9375rem] font-medium">Birth date</label>
        <input id={ids.date} type="date" required min="1800-01-01" max="2399-12-31" value={date} onChange={(e) => setDate(e.target.value)} className={field} />
      </div>
      <div>
        <label htmlFor={ids.time} className="text-[0.9375rem] font-medium">Birth time</label>
        <input id={ids.time} type="time" value={time} disabled={timeUnknown} onChange={(e) => setTime(e.target.value)} className={`${field} disabled:opacity-50`} />
        <label className="mt-2 flex min-h-11 items-center gap-2 text-[0.9375rem]">
          <input type="checkbox" checked={timeUnknown} onChange={(e) => setTimeUnknown(e.target.checked)} className="size-5 accent-[var(--accent)]" />
          Time not known
        </label>
      </div>
      <div className="relative sm:col-span-2">
        <label htmlFor={ids.city} className="text-[0.9375rem] font-medium">Birth place</label>
        <input
          id={ids.city}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={cities.length > 0}
          aria-controls={ids.list}
          aria-activedescendant={active >= 0 ? `${ids.list}-${active}` : undefined}
          placeholder="Start typing a city"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setCity(null);
            if (e.target.value.trim().length < 2) setCities([]);
          }}
          onKeyDown={(e) => {
            if (!cities.length) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, cities.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === "Enter" && active >= 0) {
              e.preventDefault();
              pick(cities[active]);
            } else if (e.key === "Escape") {
              setCities([]);
            }
          }}
          className={field}
        />
        {cities.length ? (
          <ul id={ids.list} role="listbox" className="absolute z-10 mt-1 max-h-72 w-full overflow-auto rounded-xl border border-border bg-surface py-1 shadow-lg">
            {cities.map((c, i) => (
              <li
                key={`${c.name}-${c.lat}-${c.lon}`}
                id={`${ids.list}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(c);
                }}
                className={`flex min-h-11 cursor-pointer items-center px-3 ${i === active ? "bg-accent-soft" : "hover:bg-surface-2"}`}
              >
                {cityLabel(c)}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </fieldset>
  );
}
