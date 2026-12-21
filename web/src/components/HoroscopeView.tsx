import Link from "next/link";

import { JsonLd } from "@/components/JsonLd";
import { SaveMySign } from "@/components/SaveMySign";
import { ShareButton } from "@/components/ShareButton";
import { SignSwitcher } from "@/components/SignSwitcher";
import { SIGN_FACTS, SIGN_GLYPHS, SIGNS } from "@/lib/chart";
import { type SignFacts, getHoroscopeDay } from "@/lib/horoscope";
import { absoluteUrl } from "@/lib/site";
import { formatLongDate, formatTime } from "@/lib/sky";

const ord = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;
const signAt = (sign: string, house: number) => SIGNS[(SIGNS.indexOf(sign as (typeof SIGNS)[number]) + house - 1) % 12];

// The computed block under every horoscope: the real events behind the reading, in this sign's solar houses.
function SkyFacts({ sign, f }: { sign: string; f: SignFacts }) {
  const moonMoves = f.moon.house_at_start !== f.moon.house_at_end;
  const moonIngress = f.ingresses.find((i) => i.body === "Moon");
  const items: { key: string; time?: string; text: string }[] = [];
  for (const p of f.lunar_phases) items.push({ key: `p${p.utc}`, time: p.utc, text: `${p.phase[0].toUpperCase()}${p.phase.slice(1)} in ${p.sign}, your ${ord(p.house)} house (${formatTime(p)})` });
  for (const s of f.stations)
    items.push({ key: `s${s.utc}`, time: s.utc, text: `${s.body}${s.is_ruler ? ", your ruler," : ""} turns ${s.direction} in ${s.sign}, your ${ord(s.house)} house (${formatTime(s)})` });
  for (const i of f.ingresses.filter((x) => x.body !== "Moon"))
    items.push({ key: `i${i.utc}${i.body}`, time: i.utc, text: `${i.body} ${i.retrograde ? "moves back into" : "enters"} ${i.sign}, your ${ord(i.house)} house (${formatTime(i)})` });
  for (const a of f.aspects)
    items.push({ key: `a${a.utc}${a.a}${a.b}`, time: a.utc, text: `${a.a} ${a.aspect} ${a.b}${a.involves_ruler ? " (touches your ruler)" : ""} (${formatTime(a)})` });
  items.sort((x, y) => (x.time ?? "").localeCompare(y.time ?? ""));

  return (
    <section aria-labelledby="facts-h" className="mt-8 rounded-2xl border border-border bg-surface p-5">
      <h2 id="facts-h" className="font-display text-xl font-semibold">The sky behind this reading</h2>
      <ul className="mt-3 grid gap-2 text-[0.9375rem]">
        <li>
          {moonMoves && moonIngress
            ? `The Moon moves from ${signAt(sign, f.moon.house_at_start)} (your ${ord(f.moon.house_at_start)} house) into ${signAt(sign, f.moon.house_at_end)} (your ${ord(f.moon.house_at_end)} house) at ${formatTime(moonIngress)}.`
            : `The Moon is in ${signAt(sign, f.moon.house_at_start)}, your ${ord(f.moon.house_at_start)} house, all day.`}
        </li>
        <li>
          Your ruler, {f.ruler}, is in {f.ruler_position.sign}, your {ord(f.ruler_position.house)} house
          {f.ruler_position.retrograde ? ", retrograde" : ""}.
        </li>
        {items.map((i) => (
          <li key={i.key}>{i.text}</li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-muted">
        Houses counted from {sign} as your 1st house (solar houses). Times in US Eastern time.{" "}
        <Link href="/how-we-calculate" className="underline">How we calculate</Link>
      </p>
    </section>
  );
}

export async function HoroscopeView({ sign, offset }: { sign: string; offset: 0 | 1 }) {
  const day = await getHoroscopeDay(offset);
  const slug = sign.toLowerCase();
  const when = offset === 0 ? "today" : "tomorrow";
  const glyph = SIGN_GLYPHS[SIGNS.indexOf(sign as (typeof SIGNS)[number])];

  if (!day) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="font-display text-3xl font-semibold">{sign} horoscope for {when}</h1>
        <p className="mt-3 text-lg text-muted" role="status">The sky for {when} is being calculated. Please check back in a minute.</p>
      </div>
    );
  }
  const f = day.facts.signs[sign];
  const reading = day.texts?.[sign]?.text;
  const longDate = formatLongDate(day.facts.date);
  const path = offset === 0 ? `/horoscope/${slug}` : `/horoscope/${slug}/tomorrow`;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <SignSwitcher current={sign} offset={offset} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: `${sign} horoscope for ${longDate}`,
          url: absoluteUrl(path),
          datePublished: day.facts.date,
          dateModified: day.facts.date,
        }}
      />
      <p className="text-sm text-muted">{longDate}</p>
      <h1 className="mt-1 font-display text-3xl font-semibold leading-tight sm:text-4xl">
        <span aria-hidden="true" className="text-accent">{glyph} </span>
        {sign} horoscope for {when}
      </h1>
      <p className="mt-2 text-sm text-muted">
        {SIGN_FACTS[sign].element} · {SIGN_FACTS[sign].modality} · ruled by {f.ruler}
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-2">
      <nav aria-label="Day" className="flex gap-2">
        {(
          [
            ["Today", `/horoscope/${slug}`, 0],
            ["Tomorrow", `/horoscope/${slug}/tomorrow`, 1],
          ] as const
        ).map(([label, href, o]) => (
          <Link
            key={href}
            href={href}
            aria-current={o === offset ? "page" : undefined}
            className={`min-h-11 rounded-full border px-4 py-2.5 text-[0.9375rem] ${o === offset ? "border-accent bg-accent-soft font-medium" : "border-border hover:bg-surface-2"}`}
          >
            {label}
          </Link>
        ))}
      </nav>
      <SaveMySign sign={sign} />
      <ShareButton title={`${sign} horoscope for ${when}`} path={path} />
      </div>

      {reading ? (
        <article className="mt-6">
          {reading.split(/\n\n+/).map((p, i) => (
            <p key={i} className="mb-4 text-[1.125rem] leading-relaxed">{p}</p>
          ))}
          <p className="text-sm text-muted">Written with AI help from the real sky and reviewed against our own calculations.</p>
        </article>
      ) : (
        <p className="mt-6 text-[1.0625rem] text-muted">
          The written reading for {when} is still being edited. Here is the real sky it will come from.
        </p>
      )}

      <SkyFacts sign={sign} f={f} />

      <p className="mt-8 text-[0.9375rem]">
        Your Sun sign is only one part of you.{" "}
        <Link href="/birth-chart" className="text-accent underline">See your whole birth chart</Link> or{" "}
        <Link href="/horoscope" className="text-accent underline">pick another sign</Link>.
      </p>
    </div>
  );
}
