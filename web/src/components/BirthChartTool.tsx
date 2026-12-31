"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

import { AdSlot } from "@/components/AdSlot";
import { BigThreeCard } from "@/components/BigThreeCard";
import { ChartTables } from "@/components/ChartTables";
import { ChartWheel } from "@/components/ChartWheel";
import { FocusResult } from "@/components/FocusResult";
import { SaveChartButton } from "@/components/SaveChartButton";
import { saveMySign, useMySign } from "@/lib/mySign";
import {
  type Chart,
  type ChartInput,
  type City,
  type EngineError,
  HOUSE_SYSTEM_LABELS,
  type HouseSystem,
  type NodeType,
  bigThree,
  decodeFragment,
  encodeChartFragment,
} from "@/lib/chart";

// Birth details go to the engine in a POST body through this site's /api/engine proxy. Nothing is stored.

const field = "mt-1 block min-h-11 w-full rounded-xl border border-border bg-surface px-3 text-text";
const cityLabel = (c: City) => [c.name, c.admin1 && !/^\d+$/.test(c.admin1) ? c.admin1 : "", c.country].filter(Boolean).join(", ");

type Shared = { sun: string; moon: string | null; rising: string | null };

// `focus` turns the tool into a single calculator (rising sign, Venus sign, Saturn return...): that result is shown
// first, above the Big Three and the full chart. `sharePath` is the page a copied chart link opens.
export function BirthChartTool({ links = {}, focus, submitLabel = "Calculate my chart", sharePath = "/birth-chart" }: {
  links?: Record<string, string>;
  focus?: string;
  submitLabel?: string;
  sharePath?: string;
}) {
  const ids = { date: useId(), time: useId(), city: useId(), list: useId() };
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [timeUnknown, setTimeUnknown] = useState(false);
  const [query, setQuery] = useState("");
  const [city, setCity] = useState<City | null>(null);
  const [cities, setCities] = useState<City[]>([]);
  const [active, setActive] = useState(-1);
  const [houseSystem, setHouseSystem] = useState<HouseSystem>("placidus");
  const [node, setNode] = useState<NodeType>("true");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ambiguous, setAmbiguous] = useState<{ input: ChartInput; options: NonNullable<EngineError["options"]> } | null>(null);
  const [chart, setChart] = useState<Chart | null>(null);
  const [lastInput, setLastInput] = useState<ChartInput | null>(null);
  const [lastPlace, setLastPlace] = useState("");
  const [shared, setShared] = useState<Shared | null>(null);
  const [copied, setCopied] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);

  // City search: debounced, only while the person is typing a new place.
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
        /* aborted or offline: keep the old list */
      }
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [query, city]);

  async function calculate(input: ChartInput, place: string) {
    setBusy(true);
    setError("");
    setAmbiguous(null);
    try {
      const r = await fetch("/api/engine/chart", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(input),
      });
      const body = await r.json().catch(() => null);
      if (r.ok) {
        setChart(body as Chart);
        setLastInput(input);
        setLastPlace(place);
        setShared(null);
        setCopied(false);
        if (window.location.hash) history.replaceState(null, "", window.location.pathname);
        requestAnimationFrame(() => resultRef.current?.focus());
        return;
      }
      const detail = body?.detail as EngineError | unknown[] | undefined;
      if (r.status === 409 && detail && !Array.isArray(detail) && detail.options) {
        setAmbiguous({ input, options: detail.options });
      } else if (detail && !Array.isArray(detail) && detail.message) {
        setError(detail.message);
      } else if (r.status === 422) {
        setError("Please check the date, time and place.");
      } else {
        setError("The chart engine didn't answer. Please try again in a moment.");
      }
    } catch {
      setError("We couldn't reach the chart engine. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  // A shared link (everything after "#") either redraws a chart or shows someone's Big Three.
  useEffect(() => {
    const parsed = decodeFragment(window.location.hash);
    if (!parsed) return;
    queueMicrotask(() => {
      if (parsed.kind === "big3") {
        setShared(parsed);
        return;
      }
      const i = parsed.input;
      setDate(i.date);
      setTime(i.time ?? "");
      setTimeUnknown(!i.time);
      setHouseSystem(i.house_system);
      setNode(i.node);
      setQuery(parsed.place);
      setCity({ name: parsed.place, country: "", admin1: "", lat: i.latitude, lon: i.longitude, timezone: i.timezone });
      void calculate(i, parsed.place);
    });
  }, []);

  function pick(c: City) {
    setCity(c);
    setQuery(cityLabel(c));
    setCities([]);
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!date) return setError("Please enter your birth date.");
    if (!timeUnknown && !time) return setError("Please enter your birth time, or tick “I don't know my birth time”.");
    if (!city) return setError("Please choose your birth place from the list.");
    void calculate({
        date,
        time: timeUnknown ? null : time,
        timezone: city.timezone,
        latitude: city.lat,
        longitude: city.lon,
        house_system: houseSystem,
        node,
      }, query);
  }

  async function copyChartLink() {
    if (!lastInput) return;
    const url = `${window.location.origin}${sharePath}#${encodeChartFragment(lastInput, query)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      window.prompt("Copy this link", url);
    }
  }

  const b3 = chart ? bigThree(chart) : null;

  return (
    <div className="grid gap-10">
      {shared ? (
        <section aria-labelledby="shared-h" className="rounded-2xl border border-border bg-accent-soft p-5">
          <h2 id="shared-h" className="font-display text-xl font-semibold">Someone shared their Big Three</h2>
          <div className="mt-4">
            <BigThreeCard sun={shared.sun} moon={shared.moon} rising={shared.rising} />
          </div>
          <p className="mt-4 text-[0.9375rem]">Want yours? Enter your birth details below.</p>
        </section>
      ) : null}

      <form onSubmit={onSubmit} noValidate className="grid gap-5 rounded-2xl border border-border bg-surface p-5 sm:grid-cols-2">
        <div>
          <label htmlFor={ids.date} className="text-[0.9375rem] font-medium">Birth date</label>
          <input id={ids.date} type="date" required min="1800-01-01" max="2399-12-31" value={date} onChange={(e) => setDate(e.target.value)} className={field} />
        </div>
        <div>
          <label htmlFor={ids.time} className="text-[0.9375rem] font-medium">Birth time</label>
          <input
            id={ids.time}
            type="time"
            value={time}
            disabled={timeUnknown}
            onChange={(e) => setTime(e.target.value)}
            className={`${field} disabled:opacity-50`}
          />
          <label className="mt-2 flex min-h-11 items-center gap-2 text-[0.9375rem]">
            <input type="checkbox" checked={timeUnknown} onChange={(e) => setTimeUnknown(e.target.checked)} className="size-5 accent-[var(--accent)]" />
            I don&apos;t know my birth time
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
          {city?.timezone ? <p className="mt-1 text-sm text-muted">Time zone: {city.timezone}</p> : null}
        </div>
        <details className="sm:col-span-2">
          <summary className="cursor-pointer text-[0.9375rem] font-medium text-accent">Chart settings</summary>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <label className="text-[0.9375rem] font-medium">
              House system
              <select value={houseSystem} onChange={(e) => setHouseSystem(e.target.value as HouseSystem)} className={field}>
                {Object.entries(HOUSE_SYSTEM_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>{l}{v === "placidus" ? " (default)" : ""}</option>
                ))}
              </select>
            </label>
            <label className="text-[0.9375rem] font-medium">
              Lunar node
              <select value={node} onChange={(e) => setNode(e.target.value as NodeType)} className={field}>
                <option value="true">True Node (default)</option>
                <option value="mean">Mean Node</option>
              </select>
            </label>
          </div>
        </details>
        <div className="sm:col-span-2">
          <button type="submit" disabled={busy} className="min-h-11 rounded-full bg-accent px-6 font-medium text-accent-text hover:opacity-90 disabled:opacity-60">
            {busy ? "Calculating…" : submitLabel}
          </button>
          <p className="mt-2 text-sm text-muted">
            Your details are used to calculate the chart and are not stored on our side. <Link href="/privacy" className="underline">Privacy</Link>
          </p>
        </div>
        <div aria-live="polite" className="sm:col-span-2 empty:hidden">
          {error ? <p className="text-[0.9375rem] text-danger">{error}</p> : null}
          {ambiguous ? (
            <div className="rounded-xl bg-accent-soft p-4">
              <p className="text-[0.9375rem]">
                The clocks went back that night, so {ambiguous.input.time} happened twice. Which one were you born in?
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {ambiguous.options.map((o) => (
                  <button
                    key={o.choice}
                    type="button"
                    onClick={() => calculate({ ...ambiguous.input, ambiguous: o.choice }, query)}
                    className="min-h-11 rounded-full border border-border bg-surface px-4 font-medium hover:bg-surface-2"
                  >
                    The {o.choice} one (UTC{o.utc_offset})
                  </button>
                ))}
              </div>
              <p className="mt-2 text-sm text-muted">Not sure? A birth certificate often says, or pick either: only the rising sign and houses may change.</p>
            </div>
          ) : null}
        </div>
      </form>

      {chart && b3 ? (
        <div ref={resultRef} tabIndex={-1} className="grid gap-8 outline-none">
          {focus && lastInput ? <FocusResult chart={chart} input={lastInput} focus={focus} links={links} /> : null}
          <section aria-labelledby="big3-h">
            <h2 id="big3-h" className="font-display text-2xl font-semibold">Your Big Three</h2>
            {!chart.time_known ? (
              <p className="mt-2 text-[0.9375rem] text-muted">
                Without a birth time we can&apos;t place your rising sign or houses, so this chart is drawn for noon.
                {chart.moon_range
                  ? ` Your Moon was between ${chart.moon_range.start.display} and ${chart.moon_range.end.display} that day${chart.moon_range.sign_changes ? ", so it changed sign: if you know roughly when you were born, add the time." : "."}`
                  : ""}
              </p>
            ) : null}
            <div className="mt-4">
              <BigThreeCard sun={b3.sun} moon={b3.moon} moonOptions={b3.moonOptions} rising={b3.rising} />
            </div>
            {lastInput ? <SaveChartButton chart={{ input: lastInput, place: lastPlace }} /> : null}
            <ReadMore sun={b3.sun} links={links} />
          </section>

          <AdSlot placement="below-result" id="chart-below-big3" />

          <section aria-labelledby="wheel-h">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="wheel-h" className="font-display text-2xl font-semibold">Your chart wheel</h2>
              <div className="flex flex-wrap gap-2">
              {lastInput ? (
                <Link href={`/birth-sky#${encodeChartFragment(lastInput, lastPlace)}`} className="inline-flex min-h-11 items-center rounded-full bg-accent px-4 text-[0.9375rem] font-medium text-accent-text hover:opacity-90">
                  See this sky in 3D
                </Link>
              ) : null}
              <button type="button" onClick={copyChartLink} className="min-h-11 rounded-full border border-border px-4 text-[0.9375rem] font-medium hover:bg-surface-2">
                {copied ? "Chart link copied" : "Copy chart link"}
              </button>
              </div>
            </div>
            {copied ? (
              <p className="mt-1 text-sm text-muted">This link holds your birth details, so anyone you send it to can see your chart.</p>
            ) : null}
            <p className="mt-1 text-sm text-muted">
              {chart.moment.local.replace("T", " ").slice(0, 16)} local time (UTC{chart.moment.utc_offset}) · tropical zodiac ·{" "}
              <Link href="/how-we-calculate" className="underline">how we calculate</Link>
            </p>
            <div className="mt-4">
              <ChartWheel chart={chart} />
            </div>
          </section>

          <ChartTables chart={chart} links={links} />
        </div>
      ) : null}
    </div>
  );
}

// Reading pages for this chart's Sun sign, shown only when their text is approved.
function ReadMore({ sun, links }: { sun: string; links: Record<string, string> }) {
  const slug = sun.toLowerCase();
  const mine = useMySign();
  const items = [
    { href: `/horoscope/${slug}`, label: `${sun} horoscope today` },
    ...(links[`sign|${slug}`] ? [{ href: links[`sign|${slug}`], label: `${sun}: the guide` }] : []),
    ...(links[`yearly|${slug}`] ? [{ href: links[`yearly|${slug}`], label: `${sun} in 2027` }] : []),
  ];
  return (
    <ul className="mt-4 flex flex-wrap gap-2">
      {items.map((i) => (
        <li key={i.href}>
          <Link href={i.href} className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-[0.9375rem] font-medium hover:bg-surface-2">
            {i.label}
          </Link>
        </li>
      ))}
      {mine !== undefined && mine !== sun ? (
        <li>
          <button type="button" onClick={() => saveMySign(sun)} className="inline-flex min-h-11 items-center rounded-full px-4 text-[0.9375rem] text-muted underline">
            Show {sun} on my home page
          </button>
        </li>
      ) : null}
    </ul>
  );
}
