"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { type City, SIGN_GLYPHS, SIGNS, glyph } from "@/lib/chart";

// "The sky over you": where each planet really is above (or below) the horizon for a city, now and over the next
// 48 hours, from the engine's Swiss Ephemeris positions (POST /api/sky-view, docs/CALCULATIONS.md 8a).
// The place is kept only in this browser and sent in a POST body; nothing is stored on the server.

type Frame = { utc: string; ascendant: number; bodies: [number, number, number, 0 | 1][]; ecliptic: [number, number][] };
type View = { step_minutes: number; ecliptic_step: number; bodies: string[]; frames: Frame[] };
type Place = { name: string; lat: number; lon: number; tz: string };

const KEY = "sky-place";
const DEFAULT_PLACE: Place = { name: "New York", lat: 40.7128, lon: -74.006, tz: "America/New_York" };

const WIDE = 1000;
const NARROW = 600; // phones: a narrower drawing, so planets and labels stay 12 px or larger
const HORIZON = 300;
const H = 400;
const signOf = (lon: number) => SIGNS[Math.floor((((lon % 360) + 360) % 360) / 30)];
const degIn = (lon: number) => {
  const within = ((lon % 30) + 30) % 30;
  let d = Math.floor(within);
  let m = Math.round((within - d) * 60);
  if (m === 60) [d, m] = [d + 1, 0];
  return `${d}°${String(m).padStart(2, "0")}′`;
};
const compass = (az: number) => ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"][Math.round(az / 45) % 8];

// Facing the part of the sky where the planets travel: south from the northern hemisphere, north from the southern.
function project(alt: number, az: number, facing: number, W: number) {
  const dx = ((az - facing + 540) % 360) - 180;
  const x = W / 2 + (dx * (W / 2 - 24)) / 180;
  const y = alt >= 0 ? HORIZON - (alt * (HORIZON - 24)) / 90 : HORIZON + (Math.max(alt, -40) * -(H - HORIZON - 14)) / 40;
  return { x, y, dx };
}

function readPlace(): Place {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (p && typeof p.lat === "number" && typeof p.lon === "number" && typeof p.tz === "string" && typeof p.name === "string") return p;
  } catch {
    /* storage blocked: use the default */
  }
  return DEFAULT_PLACE;
}

function PlacePicker({ place, onPick }: { place: Place; onPick: (p: Place) => void }) {
  const id = useId();
  const [editing, setEditing] = useState(false);
  const [query, setQuery] = useState("");
  const [cities, setCities] = useState<City[]>([]);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!editing || query.trim().length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/engine/cities?q=${encodeURIComponent(query.trim())}&limit=6`, { signal: ctrl.signal });
        if (r.ok) setCities((await r.json()).results ?? []);
      } catch {
        /* aborted or offline */
      }
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [query, editing]);

  if (!editing)
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted">Sky over</span>
        <strong className="font-display text-lg">{place.name}</strong>
        <button type="button" onClick={() => setEditing(true)} className="min-h-11 rounded-full border border-border px-3.5 text-sm hover:bg-surface-2">
          Change place
        </button>
      </div>
    );

  return (
    <div className="grid gap-2">
      <label htmlFor={id} className="text-sm font-medium">Your city</label>
      <div className="flex flex-wrap gap-2">
        <input
          id={id}
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Start typing a city"
          autoComplete="off"
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-border bg-surface px-3 text-base"
        />
        <button
          type="button"
          onClick={() => {
            setNote("");
            if (!navigator.geolocation) return setNote("Your browser can't share a location. Type a city instead.");
            navigator.geolocation.getCurrentPosition(
              (pos) => {
                onPick({ name: "your location", lat: pos.coords.latitude, lon: pos.coords.longitude, tz: Intl.DateTimeFormat().resolvedOptions().timeZone });
                setEditing(false);
              },
              () => setNote("Location wasn't shared. Type a city instead."),
              { maximumAge: 3_600_000, timeout: 10_000 },
            );
          }}
          className="min-h-11 rounded-full border border-border px-3.5 text-sm hover:bg-surface-2"
        >
          Use my location
        </button>
        <button type="button" onClick={() => setEditing(false)} className="min-h-11 rounded-full px-3 text-sm text-muted underline">
          Cancel
        </button>
      </div>
      {note ? <p className="text-sm text-muted" role="status">{note}</p> : null}
      {cities.length ? (
        <ul className="grid gap-1 rounded-xl border border-border bg-surface p-1">
          {cities.map((c) => (
            <li key={`${c.name}${c.lat}${c.lon}`}>
              <button
                type="button"
                onClick={() => {
                  onPick({ name: c.name, lat: c.lat, lon: c.lon, tz: c.timezone });
                  setEditing(false);
                  setQuery("");
                  setCities([]);
                }}
                className="block min-h-11 w-full rounded-lg px-3 py-2 text-left hover:bg-surface-2"
              >
                {c.name}
                <span className="text-sm text-muted">{[c.admin1 && !/^\d+$/.test(c.admin1) ? c.admin1 : "", c.country].filter(Boolean).map((s) => `, ${s}`).join("")}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function SkyView({ compact = false }: { compact?: boolean }) {
  const [place, setPlace] = useState<Place | null>(null);
  const [view, setView] = useState<View | null>(null);
  const [error, setError] = useState("");
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [visible, setVisible] = useState(!compact);
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(WIDE);
  const k = W === NARROW ? 1.3 : 1; // size of planets and labels in the drawing

  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width < 560 ? NARROW : WIDE));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  // The saved place is read after the first render, so the server HTML and the first paint match.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setPlace(readPlace()), []);

  // On the home page, fetch only once the view scrolls near the screen.
  useEffect(() => {
    if (visible || !box.current) return;
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setVisible(true), { rootMargin: "300px" });
    io.observe(box.current);
    return () => io.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!place || !visible) return;
    const ctrl = new AbortController();
    (async () => {
      setError("");
      try {
        const r = await fetch("/api/engine/sky-view", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ latitude: place.lat, longitude: place.lon }),
          signal: ctrl.signal,
        });
        if (!r.ok) throw new Error(String(r.status));
        setView(await r.json());
        setI(0);
      } catch (e) {
        if ((e as Error).name !== "AbortError") setError("The sky couldn't be calculated just now. Please try again in a minute.");
      }
    })();
    return () => ctrl.abort();
  }, [place, visible]);

  useEffect(() => {
    if (!playing || !view) return;
    const t = setInterval(() => setI((x) => (x + 1) % view.frames.length), 140);
    return () => clearInterval(t);
  }, [playing, view]);

  const choose = useCallback((p: Place) => {
    setPlace(p);
    setView(null);
    setPlaying(false);
    try {
      localStorage.setItem(KEY, JSON.stringify(p));
    } catch {
      /* storage blocked */
    }
  }, []);

  const frame = view?.frames[i];
  const facing = place && place.lat < 0 ? 0 : 180;
  const fmt = useMemo(
    () => (place ? new Intl.DateTimeFormat("en-US", { timeZone: place.tz, weekday: "short", hour: "numeric", minute: "2-digit" }) : null),
    [place],
  );

  const bodies = useMemo(() => {
    if (!view || !frame) return [];
    return view.bodies.map((name, k) => {
      const [lon, alt, az, retro] = frame.bodies[k];
      return { name, lon, alt, az, retro: retro === 1, ...project(alt, az, facing, W) };
    });
  }, [view, frame, facing, W]);

  const sun = bodies.find((b) => b.name === "Sun");
  const moon = bodies.find((b) => b.name === "Moon");
  const skyFill = !sun ? "var(--sky-night)" : sun.alt > 0 ? "var(--sky-day)" : sun.alt > -12 ? "var(--sky-twilight)" : "var(--sky-night)";
  const lit = sun && moon ? Math.round(((1 - Math.cos((((moon.lon - sun.lon) % 360) * Math.PI) / 180)) / 2) * 100) : null;
  const up = bodies.filter((b) => b.alt > 0).map((b) => b.name);
  const chosen = bodies.find((b) => b.name === picked) ?? null;

  // The ecliptic: one line through the 24 points, broken where it wraps behind the viewer.
  const path = useMemo(() => {
    if (!view || !frame) return "";
    const pts = frame.ecliptic.map(([alt, az]) => project(alt, az, facing, W));
    let d = "";
    pts.forEach((p, k) => {
      const prev = pts[(k - 1 + pts.length) % pts.length];
      d += `${k === 0 || Math.abs(p.dx - prev.dx) > 120 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)} `;
    });
    const first = pts[0], last = pts[pts.length - 1];
    if (Math.abs(first.dx - last.dx) <= 120) d += `L${first.x.toFixed(1)},${first.y.toFixed(1)}`;
    return d;
  }, [view, frame, facing, W]);

  // Which stretch of the zodiac is above the horizon, for the ribbon.
  const upArcs = useMemo(() => {
    if (!view || !frame) return [] as number[];
    return frame.ecliptic.flatMap(([alt], k) => (alt > 0 ? [k * view.ecliptic_step] : []));
  }, [view, frame]);

  const when = frame && fmt ? (i === 0 ? `Now · ${fmt.format(new Date(frame.utc))}` : fmt.format(new Date(frame.utc))) : "";

  return (
    <div ref={box} className="rounded-2xl border border-border bg-surface p-4 sm:p-6">
      {place ? <PlacePicker place={place} onPick={choose} /> : <div className="min-h-11" />}

      <div className="relative mt-4 overflow-hidden rounded-xl border border-border">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={frame ? `The sky over ${place?.name}: ${up.length ? `${up.join(", ")} above the horizon` : "no planets above the horizon"}.` : "The sky is loading."} className="block h-auto w-full">
          <rect x="0" y="0" width={W} height={HORIZON} style={{ fill: skyFill, transition: "fill 0.4s" }} />
          <rect x="0" y={HORIZON} width={W} height={H - HORIZON} style={{ fill: "var(--ground)" }} />
          <line x1="0" x2={W} y1={HORIZON} y2={HORIZON} style={{ stroke: "var(--border)" }} strokeWidth="2" />
          {[30, 60].map((a) => (
            <path key={a} d={`M0,${HORIZON - (a * (HORIZON - 24)) / 90} H${W}`} style={{ stroke: "var(--sky-grid)" }} strokeDasharray="4 8" />
          ))}
          {path ? <path d={path} fill="none" style={{ stroke: "var(--ecliptic)" }} strokeWidth="3" strokeLinecap="round" /> : null}
          {(facing === 180 ? [["E", 90], ["S", 180], ["W", 270]] : [["W", 270], ["N", 0], ["E", 90]]).map(([l, az]) => {
            const { x } = project(0, az as number, facing, W);
            return (
              <text key={l} x={x} y={HORIZON + 30} textAnchor="middle" fontSize={22 * k} fontWeight="600" style={{ fill: "var(--text-muted)" }}>
                {l === "E" ? "East" : l === "W" ? "West" : l === "S" ? "South" : "North"}
              </text>
            );
          })}
          {bodies.map((b) => {
            const big = b.name === "Sun" || b.name === "Moon";
            const r = (big ? 20 : 15) * k;
            const isPicked = picked === b.name;
            return (
              <g
                key={b.name}
                transform={`translate(${b.x.toFixed(1)},${b.y.toFixed(1)})`}
                opacity={b.alt > 0 ? 1 : 0.45}
                onClick={() => setPicked(isPicked ? null : b.name)}
                style={{ cursor: "pointer" }}
              >
                <circle r={r + 8} fill="transparent" />
                <circle
                  r={r}
                  style={{ fill: "var(--surface)", stroke: isPicked ? "var(--accent)" : b.name === "Sun" ? "var(--sun)" : "var(--text-muted)" }}
                  strokeWidth={isPicked || b.name === "Sun" ? 4 : 1.5}
                />
                <text textAnchor="middle" dy="0.35em" fontSize={(big ? 22 : 18) * k} style={{ fill: "var(--text)" }}>{glyph(b.name)}</text>
              </g>
            );
          })}
        </svg>
        {!frame && !error ? <p className="absolute inset-0 flex items-center justify-center text-sm text-muted" role="status">Working out the sky…</p> : null}
      </div>
      {error ? <p className="mt-3 text-sm text-danger" role="alert">{error}</p> : null}

      {view && frame ? (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              aria-pressed={playing}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-4 text-[0.9375rem] font-medium text-accent-text hover:opacity-90"
            >
              <span aria-hidden="true">{playing ? "❚❚" : "▶"}</span>
              {playing ? "Pause" : "Play 48 hours"}
            </button>
            {i !== 0 ? (
              <button type="button" onClick={() => { setI(0); setPlaying(false); }} className="min-h-11 rounded-full border border-border px-3.5 text-sm hover:bg-surface-2">
                Back to now
              </button>
            ) : null}
            <p className="text-[0.9375rem] font-medium" aria-live="off">{when}</p>
          </div>
          <label className="mt-2 block">
            <span className="sr-only">Move through time</span>
            <input
              type="range"
              min={0}
              max={view.frames.length - 1}
              value={i}
              onChange={(e) => { setI(Number(e.target.value)); setPlaying(false); }}
              aria-valuetext={when}
              className="w-full accent-[var(--accent)]"
            />
          </label>
          <p className="flex justify-between text-xs text-muted"><span>Now</span><span>+24 h</span><span>+48 h</span></p>

          {chosen ? (
            <p className="mt-3 rounded-xl bg-accent-soft px-4 py-3 text-[0.9375rem]" role="status">
              <strong>{chosen.name}</strong> is at {degIn(chosen.lon)} {signOf(chosen.lon)}{chosen.retro ? ", retrograde" : ""}.{" "}
              {chosen.alt > 0 ? `It is ${Math.round(chosen.alt)}° up in the ${compass(chosen.az)}.` : `It is below the horizon, ${Math.round(-chosen.alt)}° down, toward the ${compass(chosen.az)}.`}
            </p>
          ) : (
            <p className="mt-3 text-sm text-muted">Tap a planet to see where it is.</p>
          )}

          <dl className={`mt-4 grid gap-3 ${compact ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-4"}`}>
            {[
              ["Moon", moon ? `${signOf(moon.lon)}${lit !== null ? `, ${lit}% lit` : ""}` : ""],
              ["Rising now", `${signOf(frame.ascendant)} ${degIn(frame.ascendant)}`],
              ["Sun", sun ? `${signOf(sun.lon)}, ${sun.alt > 0 ? "up" : "set"}` : ""],
              ["Above the horizon", up.length ? up.join(", ") : "None"],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl border border-border p-3">
                <dt className="text-xs font-semibold uppercase tracking-wider text-muted">{k}</dt>
                <dd className="mt-1 text-[0.9375rem]">{v}</dd>
              </div>
            ))}
          </dl>

          {!compact ? (
            <div className="mt-6">
              <h3 className="font-display text-lg font-semibold">The zodiac, laid flat</h3>
              <p className="mt-1 text-sm text-muted">The same path as a ribbon, Aries to Pisces. The brighter stretch is above you now; the marker shows the sign rising in the east.<span className="sm:hidden"> Swipe to see all twelve.</span></p>
              <div className="mt-3 overflow-x-auto">
                <svg viewBox="0 0 1200 124" className="block h-auto w-full min-w-[960px]" role="img" aria-label={`Planets by sign: ${bodies.map((b) => `${b.name} in ${signOf(b.lon)}`).join(", ")}. Rising: ${signOf(frame.ascendant)}.`}>
                  {upArcs.map((lon) => (
                    <rect key={lon} x={(lon / 360) * 1200} y="0" width={(view.ecliptic_step / 360) * 1200 + 0.5} height="40" style={{ fill: "var(--accent-soft)" }} />
                  ))}
                  {SIGNS.map((s, j) => (
                    <g key={s}>
                      <rect x={j * 100} y="0" width="100" height="40" fill="none" style={{ stroke: "var(--border)" }} />
                      <text x={j * 100 + 50} y="26" textAnchor="middle" fontSize="17" style={{ fill: "var(--text)" }}>{SIGN_GLYPHS[j]} {s.slice(0, 3)}</text>
                    </g>
                  ))}
                  <line x1="0" x2="1200" y1="70" y2="70" style={{ stroke: "var(--ecliptic)" }} strokeWidth="2" />
                  <g transform={`translate(${(frame.ascendant / 360) * 1200},0)`}>
                    <line y1="40" y2="112" style={{ stroke: "var(--accent)" }} strokeWidth="2" strokeDasharray="4 3" />
                    <text y="118" textAnchor="middle" fontSize="15" fontWeight="600" style={{ fill: "var(--accent)" }}>RISING</text>
                  </g>
                  {[...bodies].sort((a, b) => a.lon - b.lon).map((b, n, arr) => {
                    const close = n > 0 && b.lon - arr[n - 1].lon < 8;
                    const x = (b.lon / 360) * 1200;
                    return (
                      <g key={b.name} transform={`translate(${x},${close && n % 2 ? 92 : 68})`}>
                        <circle r="14" style={{ fill: "var(--surface)", stroke: "var(--text-muted)" }} strokeWidth="1.2" />
                        <text textAnchor="middle" dy="0.35em" fontSize="17" style={{ fill: "var(--text)" }}>{glyph(b.name)}</text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>
          ) : null}

          <p className="mt-4 text-xs text-muted">
            Tropical zodiac, Swiss Ephemeris positions, seen from {place?.name} (times there). Height above the horizon is
            geometric, without the small lift from the atmosphere. Positions only, no predictions.
          </p>
        </>
      ) : null}
    </div>
  );
}
