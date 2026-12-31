"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { type BirthValue, BirthInput } from "@/components/BirthInput";
import { ChartTables } from "@/components/ChartTables";
import { ChartWheel } from "@/components/ChartWheel";
import { type Side, placeLabels } from "@/components/birthSky/labels";
import type { BirthSkyScene, LabelSpot } from "@/components/birthSky/scene";
import { type BirthSkyChart, BODY_FACTS, whereInSky } from "@/lib/birthSky";
import { ASPECT_GLYPHS, type ChartInput, bigThree, decodeFragment, encodeChartFragment, glyph } from "@/lib/chart";
import { postEngine } from "@/lib/enginePost";
import { useMyChart } from "@/lib/myChart";
import { SITE } from "@/lib/site";
import { birthDate, clock, ord } from "@/lib/transits";

// The 3D birth sky. The scene (components/birthSky/scene.ts, with three.js) is loaded only when a visitor asks for it,
// so the page itself stays light. Everything the scene shows is also on the page as buttons, text and tables.

type Shown = { chart: BirthSkyChart; title: string; detail: string; input: ChartInput | null; place: string };
type Stage = "poster" | "loading" | "live" | "failed";

const pill = "inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-surface/80 px-4 text-[0.9375rem] font-medium backdrop-blur hover:bg-surface-2";
const primary = "inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 text-[0.9375rem] font-medium text-accent-text hover:opacity-90";
const round = "inline-flex size-11 items-center justify-center rounded-full border border-border bg-surface/80 text-lg backdrop-blur hover:bg-surface-2 aria-pressed:border-accent aria-pressed:text-accent";
const ANGLES = ["Ascendant", "Midheaven"] as const;
const SHORT: Record<string, string> = { Ascendant: "Rising", Midheaven: "Midheaven", Descendant: "Setting", "Imum Coeli": "IC", N: "North", E: "East", S: "South", W: "West" };

export function BirthSkyTool({ sample, links }: { sample: BirthSkyChart; links: Record<string, string> }) {
  const sampleShown = useMemo<Shown>(() => ({
    chart: sample, title: "The night of the first Moonwalk", detail: "Cape Kennedy, Florida, July 20, 1969, 10:56 PM", input: null, place: "",
  }), [sample]);
  const [shown, setShown] = useState<Shown>(sampleShown);
  const [stage, setStage] = useState<Stage>("poster");
  const [progress, setProgress] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [folded, setFolded] = useState(false);
  const [lines, setLines] = useState(false);
  const [caption, setCaption] = useState<string | null>(null);
  const [full, setFull] = useState(false);
  const [entry, setEntry] = useState<BirthValue>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const saved = useMyChart();

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRefs = useRef(new Map<string, HTMLElement>());
  const scene = useRef<BirthSkyScene | null>(null);
  const tour = useRef<ReturnType<typeof setTimeout>[]>([]);
  const starting = useRef(false);
  const latest = useRef<Shown>(sampleShown);

  const stopTour = useCallback(() => {
    tour.current.forEach(clearTimeout);
    tour.current = [];
    scene.current?.setDrift(0);
    setCaption(null);
  }, []);

  const pick = useCallback((name: string | null) => {
    setPicked(name);
    scene.current?.select(name);
  }, []);

  const start = useCallback(async () => {
    if (starting.current || !canvasRef.current || !stageRef.current) return;
    starting.current = true;
    setStage("loading");
    setProgress(0);
    let made: BirthSkyScene | null = null;
    try {
      const { BirthSkyScene } = await import("@/components/birthSky/scene");
      const sides = new Map<string, Side>(), sizes = new Map<string, { w: number; h: number }>();
      let wheelSizes = false;
      const box = stageRef.current;
      made = new BirthSkyScene({
        canvas: canvasRef.current,
        reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
        onPick: (n) => { stopTour(); setPicked(n); scene.current?.select(n); },
        onLabels: (spots, fold) => {
          const wheel = fold > 0.5;
          if (wheel !== wheelSizes || box.dataset.wheel === undefined) {
            box.dataset.wheel = String(wheel);
            wheelSizes = wheel;
            sizes.clear();
          }
          positionLabels(labelRefs.current, spots, sides, sizes, fold);
        },
      });
      await made.load(setProgress);
      made.setChart(latest.current.chart);
      made.resize(box.clientWidth, box.clientHeight);
      scene.current = made;
      made.start();
      setStage("live");
      // On a phone, swiping up and down has to scroll the page, so looking around freely needs the whole screen.
      if (matchMedia("(max-width: 639px) and (pointer: coarse)").matches) setFull(true);
    } catch {
      // No WebGL, or a file did not arrive. The flat chart and the tables below still work, so say so and stay useful.
      made?.dispose();
      starting.current = false;
      setStage("failed");
    }
  }, [stopTour]);

  // Draw only while the stage is on screen and the tab is in front.
  useEffect(() => {
    if (stage !== "live") return;
    const box = stageRef.current!, s = scene.current!;
    let seen = true;
    const sync = () => (seen && document.visibilityState === "visible" ? s.start() : s.stop());
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); });
    const ro = new ResizeObserver(() => s.resize(box.clientWidth, box.clientHeight));
    io.observe(box);
    ro.observe(box);
    document.addEventListener("visibilitychange", sync);
    return () => {
      io.disconnect();
      ro.disconnect();
      s.stop();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [stage]);

  // Full screen is a fixed layer rather than the browser's own mode, which iPhones do not offer to web pages.
  useEffect(() => {
    if (scene.current) scene.current.wheelZoom = full;
    if (!full) return;
    const before = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    const onEsc = (e: KeyboardEvent) => e.key === "Escape" && setFull(false);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.documentElement.style.overflow = before;
      document.removeEventListener("keydown", onEsc);
    };
  }, [full]);

  // Next.js keeps a page alive, hidden, after a visitor leaves it: free the graphics memory then.
  useEffect(() => () => {
    tour.current.forEach(clearTimeout);
    scene.current?.dispose();
    if (scene.current) {
      scene.current = null;
      starting.current = false;
      setStage("poster");
      setFull(false);
    }
  }, []);

  const show = useCallback(async (input: ChartInput, place: string) => {
    setBusy(true);
    setError("");
    const r = await postEngine<BirthSkyChart>("birth-sky", input, ["."]);
    setBusy(false);
    if ("error" in r) return setError(r.error);
    const next: Shown = {
      chart: r.data, title: "Your birth sky", input, place,
      detail: `${place ? `${place.split(",")[0]}, ` : ""}${birthDate(input.date)}${input.time ? `, ${clock(input.time)}` : ", time not known"}`,
    };
    latest.current = next;
    stopTour();
    setShown(next);
    setPicked(null);
    setFolded(false);
    if (scene.current) {
      scene.current.setFold(false);
      scene.current.setChart(next.chart);
    } else void start();
    stageRef.current?.scrollIntoView({ block: "start" });
  }, [start, stopTour]);

  // Arriving from a birth chart: the details are in the part of the link after "#", which is never sent to a server.
  useEffect(() => {
    const parsed = decodeFragment(window.location.hash);
    if (parsed?.kind !== "chart") return;
    history.replaceState(null, "", window.location.pathname);
    queueMicrotask(() => void show(parsed.input, parsed.place));
  }, [show]);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!entry) return setError("Please fill in your birth date, a time (or tick “Time not known”) and a place from the list.");
    void show(entry.input, entry.place);
  }

  function fold(on: boolean) {
    pick(null);
    setFolded(on);
    scene.current?.setFold(on);
  }

  function playTour() {
    const s = scene.current;
    if (!s) return;
    stopTour();
    fold(false);
    const { chart } = shown, mine = !!shown.input, b3 = bigThree(chart);
    const moon = whereInSky(chart.sky.bodies.Moon), sun = whereInSky(chart.sky.bodies.Sun);
    const lower = (t: string | null) => (t ? `: ${t.charAt(0).toLowerCase()}${t.slice(1)}` : "");
    const focus = (n: string) => () => { s.setDrift(0); s.select(n); };
    const steps: [number, string, () => void][] = [
      [5500, mine ? "This is the sky at the moment you were born." : `${shown.detail}.`, () => { s.home(); s.setDrift(4); }],
      [5500, "The band of colour is the zodiac: the belt of sky the Sun, Moon and planets travel along.", () => s.setDrift(5)],
      [5500, `The Moon in ${b3.moon ?? b3.moonOptions!.join(" or ")}${lower(moon)}.`, focus("Moon")],
      [5500, `The Sun in ${b3.sun}${lower(sun)}.`, focus("Sun")],
      ...(chart.angles ? [[5500, `${chart.angles.ascendant.sign} coming up in the east: ${mine ? "your" : "the"} rising sign.`, focus("Ascendant")] as [number, string, () => void]] : []),
      [2600, "Now step outside the sky.", () => { s.select(null); s.home(); }],
      [7000, chart.angles ? "It folds into the chart wheel. East, where signs rise, is on the left." : "It folds into the chart wheel.", () => { setFolded(true); s.setFold(true); }],
    ];
    let at = 0;
    for (const [ms, text, act] of steps) {
      tour.current.push(setTimeout(() => { setCaption(text); act(); }, at));
      at += ms;
    }
    tour.current.push(setTimeout(stopTour, at));
  }

  async function savePicture() {
    const blob = await scene.current?.picture(1080, 1350, (c, spots, f) => drawPicture(c, spots, f, shown));
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = folded ? "chart-wheel.png" : "birth-sky.png";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  function onKey(e: React.KeyboardEvent) {
    const s = scene.current;
    if (!s || e.target !== e.currentTarget) return;
    const moves: Record<string, () => void> = {
      ArrowLeft: () => s.look(-8, 0), ArrowRight: () => s.look(8, 0), ArrowUp: () => s.look(0, 8), ArrowDown: () => s.look(0, -8),
      "+": () => s.zoomBy(0.85), "=": () => s.zoomBy(0.85), "-": () => s.zoomBy(1.18), Escape: () => pick(null),
    };
    if (!moves[e.key]) return;
    e.preventDefault();
    moves[e.key]();
  }

  const { chart } = shown;
  const names = chart.bodies.map((b) => b.name);
  const live = stage === "live";

  return (
    <div className="grid gap-10">
      <section aria-labelledby="stage-h">
        <h2 id="stage-h" className="sr-only">{shown.title}</h2>
        {/* The night sky stays dark in both themes, so the stage always uses the dark tokens. */}
        <div ref={stageRef} data-theme="dark"
          className={`group overflow-hidden bg-bg text-text ${full ? "fixed inset-0 z-50"
            : `relative -mx-4 ${stage === "poster" ? "h-[min(50svh,44rem)] min-h-[22rem] sm:h-[min(78svh,44rem)]" : "h-[min(78svh,44rem)] min-h-[30rem]"} scroll-mt-32 sm:mx-0 sm:rounded-2xl sm:border sm:border-border`}`}>
          <canvas ref={canvasRef} tabIndex={live ? 0 : -1} role="img" onKeyDown={onKey} onPointerDown={() => caption && stopTour()}
            aria-label={`${shown.title} in 3D. Use the arrow keys to look around and plus or minus to zoom. Every planet is also in the list below.`}
            className={`absolute inset-0 size-full focus-visible:outline-offset-[-3px] ${live ? "cursor-grab active:cursor-grabbing" : "invisible"} ${full ? "touch-none" : "touch-pan-y"}`} />

          {live ? (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              {[...names, ...(chart.angles ? ["Ascendant", "Midheaven", "Descendant", "Imum Coeli", "N", "E", "S", "W"] : [])].map((n) => {
                const b = chart.bodies.find((x) => x.name === n);
                return (
                  <span key={n} ref={(el) => { if (el) labelRefs.current.set(n, el); else labelRefs.current.delete(n); }}
                    className={`invisible absolute left-0 top-0 whitespace-nowrap rounded-full px-1.5 text-xs leading-5 [text-shadow:0_1px_3px_#000,0_0_8px_#000] ${picked === n ? "font-semibold text-accent" : b ? "" : "font-medium text-accent"}`}>
                    {b ? <span className="text-sm">{glyph(n)}</span> : null}
                    <span className="group-data-[wheel=true]:hidden"> {SHORT[n] ?? n}</span>
                    {b ? <span className="hidden tabular-nums sm:group-data-[wheel=true]:inline"> {Math.floor(b.degree)}°{b.retrograde ? "℞" : ""}</span>
                      : <span className="hidden group-data-[wheel=true]:inline"> {n === "Ascendant" ? "AC" : n === "Midheaven" ? "MC" : n === "Descendant" ? "DC" : "IC"}</span>}
                  </span>
                );
              })}
            </div>
          ) : (
            <>
              <Image src="/sky/poster.webp" alt="" fill preload unoptimized sizes="(min-width: 1024px) 992px, 100vw" className="object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/30 to-transparent" />
            </>
          )}

          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3 sm:p-4">
            <p className="rounded-xl bg-bg/60 px-3 py-2 backdrop-blur-sm">
              <span className="block font-display text-lg font-semibold leading-tight">{shown.title}</span>
              <span className="block text-sm text-muted">{shown.detail}</span>
            </p>
            {live ? (
              <div className="pointer-events-auto flex gap-2">
                <button type="button" aria-pressed={lines} title="Constellations" aria-label="Show the constellations"
                  onClick={() => { scene.current?.setConstellations(!lines); setLines(!lines); }} className={round}>
                  <Icon d="M5 6l6 3 3 7 6 2M11 9l7-5" dots={[[5, 6], [11, 9], [14, 16], [20, 18], [18, 4]]} />
                </button>
                <button type="button" title="Save a picture" aria-label="Save a picture" onClick={() => void savePicture()} className={round}>
                  <Icon d="M12 4v11m0 0l-4-4m4 4l4-4M5 19h14" />
                </button>
                  <button type="button" title={full ? "Leave full screen" : "Full screen"} aria-label={full ? "Leave full screen" : "Full screen"}
                    onClick={() => setFull(!full)} className={round}>
                    <Icon d={full ? "M6 6l12 12M18 6L6 18" : "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"} />
                  </button>
              </div>
            ) : null}
          </div>

          <div className="pointer-events-none absolute inset-x-0 bottom-0 grid justify-items-center gap-3 p-3 sm:p-4">
            {live && picked && !caption ? <Detail name={picked} chart={chart} links={links} onClose={() => pick(null)} /> : null}
            {caption ? <p className="max-w-xl rounded-2xl bg-bg/75 px-4 py-3 text-center font-display text-lg leading-snug backdrop-blur-sm">{caption}</p> : null}
            {stage === "poster" || stage === "loading" ? (
              <div className="pointer-events-auto grid justify-items-center gap-3 pb-4 text-center">
                {stage === "loading" ? (
                  <p role="status" className="rounded-full bg-bg/75 px-5 py-2.5">Bringing up the sky… {Math.round(progress * 100)}%</p>
                ) : (
                  <>
                    <button type="button" onClick={() => void start()} className={`${primary} min-h-12 px-7 text-base`}>
                      {shown.input ? "Step into your sky" : "Step into this sky"}
                    </button>
                    <a href="#your-sky" className="inline-flex min-h-11 items-center px-3 text-[0.9375rem] underline">or use your own birth details</a>
                  </>
                )}
              </div>
            ) : null}
            {stage === "failed" ? (
              <div role="alert" className="pointer-events-auto max-w-md rounded-2xl bg-bg/85 p-4 text-center">
                <p>The 3D sky couldn&apos;t start on this device. The same chart is drawn flat further down this page.</p>
                <button type="button" onClick={() => void start()} className={`${pill} mt-3`}>Try again</button>
              </div>
            ) : null}
            {live ? (
              <div className="pointer-events-auto flex flex-wrap justify-center gap-2">
                <button type="button" onClick={() => { stopTour(); fold(!folded); }} className={primary}>
                  {folded ? "Back into the sky" : "Fold into a chart"}
                </button>
                <button type="button" onClick={() => (caption ? stopTour() : playTour())} className={pill}>{caption ? "Stop the tour" : "Play the tour"}</button>
              </div>
            ) : null}
          </div>
        </div>

        {live ? (
          <>
            <p className="mt-3 text-sm text-muted">
              {folded
                ? "This is the same sky from outside, laid flat. Drag to tilt it, and tap a planet to see its aspects."
                : "Drag to look around, pinch to zoom (Ctrl and scroll with a mouse), and tap a planet."}
              {!folded && chart.angles ? " Planets below the horizon shine up through the lake." : ""}
            </p>
            <ul aria-label="Find a planet" className="mt-3 flex flex-wrap gap-2">
              {[...names, ...(chart.angles ? ANGLES : [])].map((n) => (
                <li key={n}>
                  <button type="button" aria-pressed={picked === n} onClick={() => { stopTour(); pick(picked === n ? null : n); }}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-[0.9375rem] hover:bg-surface-2 aria-pressed:border-accent aria-pressed:bg-accent-soft">
                    {n in SHORT ? null : <span aria-hidden="true" className="text-accent">{glyph(n)}</span>}{SHORT[n] ?? n}
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </section>

      <section id="your-sky" aria-labelledby="your-sky-h" className="scroll-mt-32">
        <h2 id="your-sky-h" className="font-display text-2xl font-semibold">See the sky you were born under</h2>
        {saved ? (
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-accent bg-accent-soft p-4">
            <p className="text-[0.9375rem]">You saved a chart on this device: {birthDate(saved.input.date)}{saved.place ? `, ${saved.place.split(",")[0]}` : ""}.</p>
            <button type="button" disabled={busy} onClick={() => void show(saved.input, saved.place)} className={primary}>Show my saved sky</button>
          </div>
        ) : null}
        <form onSubmit={onSubmit} noValidate className="mt-4 grid gap-4">
          <BirthInput legend={saved ? "Or another birth" : "Your birth details"} onChange={setEntry} />
          <div aria-live="polite" className="empty:hidden">{error ? <p className="text-danger">{error}</p> : null}</div>
          <div>
            <button type="submit" disabled={busy} className={`${primary} px-6 text-base disabled:opacity-60`}>{busy ? "Finding your sky…" : "Show my sky"}</button>
            <p className="mt-2 text-sm text-muted">
              Your details are used to calculate the sky and are not stored on our side. <Link href="/privacy" className="underline">Privacy</Link>
            </p>
          </div>
        </form>
      </section>

      <section aria-labelledby="flat-h">
        <h2 id="flat-h" className="font-display text-2xl font-semibold">{shown.input ? "Your chart, drawn flat" : "The same sky as a flat chart"}</h2>
        <p className="mt-1 text-[0.9375rem] text-muted">{shown.title}: {shown.detail}. Tropical zodiac{chart.houses ? ", Placidus houses" : ""}.</p>
        {!chart.time_known ? (
          <p className="mt-2 text-[0.9375rem] text-muted">
            Without a birth time we can&apos;t tell which way the sky was turned, so there is no horizon, rising sign or houses. The planets are shown for noon.
          </p>
        ) : null}
        <div className="mt-4"><ChartWheel chart={chart} /></div>
        <details className="mt-4 rounded-2xl border border-border bg-surface p-4">
          <summary className="cursor-pointer font-medium text-accent">Placements, houses and aspects</summary>
          <div className="mt-4"><ChartTables chart={chart} links={links} /></div>
        </details>
        {shown.input ? (
          <p className="mt-4"><Link href={`/birth-chart#${encodeChartFragment(shown.input, shown.place)}`} className="text-accent underline">Open the full birth chart</Link></p>
        ) : null}
      </section>
    </div>
  );
}

function Detail({ name, chart, links, onClose }: { name: string; chart: BirthSkyChart; links: Record<string, string>; onClose: () => void }) {
  const body = chart.bodies.find((b) => b.name === name);
  const angle = name === "Ascendant" ? chart.angles?.ascendant : name === "Midheaven" ? chart.angles?.midheaven : undefined;
  const at = body ?? angle, facts = BODY_FACTS[name];
  if (!at || !facts) return null;
  const where = whereInSky(chart.sky.bodies[name]);
  const aspects = chart.aspects.filter((a) => a.a === name || a.b === name).slice(0, 3);
  const link = links[`${name === "Ascendant" ? "Rising" : name}|${at.sign}`];
  const unsure = name === "Moon" && !chart.time_known && chart.moon_range?.sign_changes;
  return (
    <div role="region" aria-label={name} className="pointer-events-auto relative w-full max-w-md rounded-2xl border border-border bg-surface/90 p-4 backdrop-blur sm:absolute sm:right-4 sm:bottom-20 sm:w-80">
      <button type="button" onClick={onClose} aria-label="Close" className="absolute right-1 top-1 inline-flex size-11 items-center justify-center text-xl text-muted hover:text-text">×</button>
      <h3 className="pr-9 font-display text-xl font-semibold leading-tight">
        {body ? <span aria-hidden="true" className="text-accent">{glyph(name)} </span> : null}
        {name === "Ascendant" ? "Rising sign" : name} in {unsure ? `${chart.moon_range!.start.sign} or ${chart.moon_range!.end.sign}` : at.sign}
      </h3>
      <p className="mt-1 text-sm tabular-nums text-muted">
        {at.display}{body?.house ? ` · ${ord(body.house)} house` : ""}{body?.retrograde && !/Node/.test(name) ? " · retrograde" : ""}
      </p>
      {where ? <p className="mt-2 text-[0.9375rem]">{where}.</p> : null}
      <p className="mt-2 text-[0.9375rem]">{facts.what} <span className="text-muted">Astrologers read it for {facts.reads}.</span></p>
      {aspects.length ? (
        <ul className="mt-2 hidden flex-wrap gap-x-3 text-sm text-muted sm:flex">
          {aspects.map((a) => <li key={`${a.a}${a.b}`}><span aria-hidden="true">{ASPECT_GLYPHS[a.aspect]}</span> {a.aspect} {a.a === name ? a.b : a.a}</li>)}
        </ul>
      ) : null}
      {link ? <p className="mt-2"><Link href={link} className="text-[0.9375rem] text-accent underline">Read about {name === "Ascendant" ? "rising" : name} in {at.sign}</Link></p> : null}
    </div>
  );
}

function Icon({ d, dots = [] }: { d: string; dots?: [number, number][] }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth={dots.length ? 1.2 : 1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
      {dots.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={1.8} fill="currentColor" stroke="none" />)}
    </svg>
  );
}

const ORDER = ["Ascendant", "Midheaven", "Descendant", "Imum Coeli", "Sun", "Moon", "Venus", "Mars", "Mercury", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto",
  "North Node", "South Node", "Chiron", "Lilith", "Part of Fortune", "N", "E", "S", "W"];

// Runs every frame, so it writes styles straight to the tags instead of going through React.
function positionLabels(els: Map<string, HTMLElement>, spots: Map<string, LabelSpot>, sides: Map<string, Side>, sizes: Map<string, { w: number; h: number }>, fold: number) {
  const size = (n: string) => {
    let s = sizes.get(n);
    if (!s) {
      const el = els.get(n);
      s = { w: el?.offsetWidth ?? 60, h: el?.offsetHeight ?? 20 };
      if (s.w) sizes.set(n, s);
    }
    return s;
  };
  // Mid-fold everything is moving: hide the tags and bring them back when it settles.
  const moving = fold > 0.04 && fold < 0.94;
  const placed = moving ? new Map() : placeLabels(spots, size, sides, ORDER.filter((n) => els.has(n)));
  for (const [n, el] of els) {
    const p = placed.get(n);
    el.style.visibility = p ? "visible" : "hidden";
    if (!p) continue;
    el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
    el.style.opacity = spots.get(n)!.under ? "0.72" : "1";
  }
}

function drawPicture(c: CanvasRenderingContext2D, spots: Map<string, LabelSpot>, fold: number, shown: Shown) {
  const { width: w, height: h } = c.canvas, wheel = fold > 0.5;
  c.textBaseline = "top";
  c.shadowColor = "rgba(0,0,0,0.9)";
  c.shadowBlur = 8;
  const text = (n: string) => {
    const b = shown.chart.bodies.find((x) => x.name === n);
    if (!b) return wheel ? ({ Ascendant: "AC", Midheaven: "MC", Descendant: "DC", "Imum Coeli": "IC" }[n] ?? "") : SHORT[n] ?? n;
    return wheel ? `${glyph(n)} ${Math.floor(b.degree)}°${b.retrograde ? "℞" : ""}` : `${glyph(n)} ${n}`;
  };
  c.font = "500 25px system-ui, sans-serif";
  const tags = placeLabels(spots, (n) => ({ w: c.measureText(text(n)).width, h: 30 }), new Map(), ORDER);
  c.fillStyle = "#f1ecf7";
  for (const [n, p] of tags) if (p.y > 150 && p.y < h - 130) c.fillText(text(n), p.x, p.y);
  c.textAlign = "center";
  c.font = "600 50px Georgia, serif";
  c.fillText(shown.title, w / 2, 46);
  c.font = "400 27px system-ui, sans-serif";
  c.fillStyle = "#cfc5e2";
  c.fillText(shown.detail, w / 2, 110);
  c.fillStyle = "#f1ecf7";
  c.font = "500 28px system-ui, sans-serif";
  c.fillText(`See yours at ${new URL(SITE.url).host}/birth-sky`, w / 2, h - 66);
}
