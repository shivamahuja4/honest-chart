"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import { type BirthValue, BirthInput } from "@/components/BirthInput";
import { ShareCard } from "@/components/ShareCard";
import { ASPECT_GLYPHS, type Chart, type ChartInput, SIGN_GLYPHS, SIGNS, bigThree, glyph } from "@/lib/chart";

// Two birth charts side by side: every major aspect between one person's planets and the other's, and where each
// person's planets fall in the other's houses. Both people's details go to the engine in one POST body and are not
// stored. No score: we don't reduce a relationship to a number.

type SynAspect = { a: string; b: string; aspect: string; angle: number; orb: number; a_sign: string; b_sign: string };
type Overlay = { body: string; sign: string; house: number };
type Synastry = { a: Chart; b: Chart; aspects: SynAspect[]; a_in_b_houses: Overlay[] | null; b_in_a_houses: Overlay[] | null;
  moon_uncertain: { a: boolean; b: boolean } };

const g = (sign: string) => SIGN_GLYPHS[SIGNS.indexOf(sign as (typeof SIGNS)[number])];
const ord = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;
const KIND: Record<string, string> = { conjunction: "blending", trine: "flowing", sextile: "flowing", square: "tense", opposition: "tense" };
const deg = (orb: number) => `${Math.floor(orb)}°${String(Math.round((orb % 1) * 60)).padStart(2, "0")}′`;
const field = "mt-1 block min-h-11 w-full rounded-xl border border-border bg-surface px-3 text-text";

export function SynastryTool({ pairLinks }: { pairLinks: Record<string, string> }) {
  const [nameA, setNameA] = useState("");
  const [nameB, setNameB] = useState("");
  const [a, setA] = useState<BirthValue>(null);
  const [b, setB] = useState<BirthValue>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Synastry | null>(null);
  const [filter, setFilter] = useState<"all" | "flowing" | "tense" | "blending">("all");
  const resultRef = useRef<HTMLDivElement>(null);
  const A = nameA.trim() || "Person 1";
  const B = nameB.trim() || "Person 2";

  async function run(ia: ChartInput, ib: ChartInput) {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/engine/synastry", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ a: ia, b: ib }) });
      const body = await r.json().catch(() => null);
      if (r.ok) {
        setResult(body);
        requestAnimationFrame(() => resultRef.current?.focus());
      } else if (r.status === 409) {
        // A birth time that happened twice (clocks went back): use the earlier one and say so.
        await run({ ...ia, ambiguous: ia.ambiguous ?? "earlier" }, { ...ib, ambiguous: ib.ambiguous ?? "earlier" });
      } else if (r.status === 429) setError("That's a lot of charts in a short time. Please wait a minute and try again.");
      else setError(body?.detail?.message ?? "Please check both sets of birth details.");
    } catch {
      setError("We couldn't reach the chart engine. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!a || !b) return setError("Please fill in a date, a time (or tick “Time not known”) and a place from the list for both people.");
    void run(a.input, b.input);
  }

  const b3a = result ? bigThree(result.a) : null;
  const b3b = result ? bigThree(result.b) : null;
  const shown = result ? result.aspects.filter((x) => filter === "all" || KIND[x.aspect] === filter) : [];
  const pair = b3a && b3b ? pairLinks[[b3a.sun, b3b.sun].sort((x, y) => SIGNS.indexOf(x as (typeof SIGNS)[number]) - SIGNS.indexOf(y as (typeof SIGNS)[number])).join("|")] : undefined;

  return (
    <div className="grid gap-8">
      <form onSubmit={onSubmit} noValidate className="grid gap-5">
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="grid gap-3">
            <label className="text-[0.9375rem] font-medium">First name (optional)
              <input value={nameA} onChange={(e) => setNameA(e.target.value)} maxLength={30} className={field} autoComplete="off" />
            </label>
            <BirthInput legend={nameA.trim() || "Person 1"} onChange={setA} />
          </div>
          <div className="grid gap-3">
            <label className="text-[0.9375rem] font-medium">Their first name (optional)
              <input value={nameB} onChange={(e) => setNameB(e.target.value)} maxLength={30} className={field} autoComplete="off" />
            </label>
            <BirthInput legend={nameB.trim() || "Person 2"} onChange={setB} />
          </div>
        </div>
        <div>
          <button type="submit" disabled={busy} className="min-h-11 rounded-full bg-accent px-6 font-medium text-accent-text hover:opacity-90 disabled:opacity-60">
            {busy ? "Comparing…" : "Compare our charts"}
          </button>
          <p className="mt-2 text-sm text-muted">Names stay in your browser. Birth details are used for this comparison only and are not stored.</p>
          <div aria-live="polite">{error ? <p className="mt-2 text-danger">{error}</p> : null}</div>
        </div>
      </form>

      {result && b3a && b3b ? (
        <div ref={resultRef} tabIndex={-1} className="grid gap-8 outline-none">
          <section aria-labelledby="pair-h" className="rounded-2xl border border-accent bg-accent-soft p-5">
            <h2 id="pair-h" className="font-display text-2xl font-semibold">{A} and {B}</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {([[A, b3a], [B, b3b]] as const).map(([name, x]) => (
                <div key={name} className="rounded-xl bg-surface p-4">
                  <p className="font-semibold">{name}</p>
                  <p className="mt-1 text-[0.9375rem]">
                    <span aria-hidden="true" className="text-accent">{g(x.sun)}</span> {x.sun} Sun ·{" "}
                    {x.moon ? <>{x.moon} Moon</> : <>{x.moonOptions?.join(" or ")} Moon</>} ·{" "}
                    {x.rising ? <>{x.rising} rising</> : <span className="text-muted">rising needs a time</span>}
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[0.9375rem]">
              We found <strong>{result.aspects.length}</strong> aspects between your charts. The tightest ones (smallest orb) are
              usually felt most. We don&apos;t give a compatibility score: every pair has easy and hard contacts.
            </p>
            {pair ? <p className="mt-2"><Link href={pair} className="text-accent underline">Read about {b3a.sun} and {b3b.sun} together</Link></p> : null}
            <ShareCard kicker="Our synastry" title={`${b3a.sun} + ${b3b.sun}`}
              lines={result.aspects.slice(0, 3).map((x) => `${A}'s ${x.a} ${x.aspect} ${B}'s ${x.b}`)}
              fileName="our-synastry" shareText="We compared our birth charts. Try it with someone, free:" sharePath="/synastry" button="Share our card" />
          </section>

          <section aria-labelledby="asp-h">
            <h2 id="asp-h" className="font-display text-2xl font-semibold">Aspects between your charts</h2>
            <div role="group" aria-label="Show" className="mt-3 flex flex-wrap gap-2">
              {(["all", "flowing", "tense", "blending"] as const).map((f) => (
                <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}
                  className={`min-h-11 rounded-full border px-4 text-[0.9375rem] font-medium capitalize ${filter === f ? "border-accent bg-accent-soft" : "border-border hover:bg-surface-2"}`}>
                  {f === "all" ? "All" : f === "flowing" ? "Flowing (trine, sextile)" : f === "tense" ? "Tense (square, opposition)" : "Blending (conjunction)"}
                </button>
              ))}
            </div>
            <ol className="mt-3 divide-y divide-border rounded-2xl border border-border bg-surface">
              {shown.map((x) => (
                <li key={`${x.a}-${x.b}-${x.aspect}`} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3">
                  <span>
                    {A}&apos;s <span aria-hidden="true" className="text-accent">{glyph(x.a)}</span> <strong>{x.a}</strong> in {x.a_sign}{" "}
                    <span aria-hidden="true" className="text-accent">{ASPECT_GLYPHS[x.aspect]}</span> {x.aspect}{" "}
                    {B}&apos;s <span aria-hidden="true" className="text-accent">{glyph(x.b)}</span> <strong>{x.b}</strong> in {x.b_sign}
                  </span>
                  <span className="text-sm tabular-nums text-muted">orb {deg(x.orb)} · {KIND[x.aspect]}</span>
                </li>
              ))}
            </ol>
            {result.moon_uncertain.a || result.moon_uncertain.b ? (
              <p className="mt-2 text-sm text-muted">
                Without a birth time for {result.moon_uncertain.a && result.moon_uncertain.b ? "either of you" : result.moon_uncertain.a ? A : B}, that
                Moon is placed at noon and could be up to about 6° away, so treat its aspects as rough.
              </p>
            ) : null}
            <p className="mt-2 text-sm text-muted">
              Orbs as in our birth charts: up to 8° when the Sun or Moon is involved, 6° otherwise. <Link href="/how-we-calculate" className="underline">How we calculate</Link>
            </p>
          </section>

          <section aria-labelledby="ov-h">
            <h2 id="ov-h" className="font-display text-2xl font-semibold">Where you land in each other&apos;s chart</h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              {([[A, B, result.a_in_b_houses], [B, A, result.b_in_a_houses]] as const).map(([from, to, list]) => (
                <div key={from} className="rounded-2xl border border-border bg-surface p-4">
                  <h3 className="font-semibold">{from}&apos;s planets in {to}&apos;s houses</h3>
                  {list ? (
                    <ul className="mt-2 grid gap-1 text-[0.9375rem]">
                      {list.map((o) => (
                        <li key={o.body}><span aria-hidden="true" className="text-accent">{glyph(o.body)}</span> {o.body} ({o.sign}): {to}&apos;s {ord(o.house)} house</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-[0.9375rem] text-muted">Needs {to}&apos;s birth time, because houses depend on it.</p>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
