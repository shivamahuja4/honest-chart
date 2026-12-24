import Link from "next/link";
import { notFound } from "next/navigation";

import { EvergreenArticle, FactsBox, Unavailable } from "@/components/Evergreen";
import { HoroscopeTabs } from "@/components/HoroscopeTabs";
import { SignSwitcher } from "@/components/SignSwitcher";
import { SIGN_FACTS, SIGNS } from "@/lib/chart";
import { formatEt, getAlmanac, getTexts, MONTHS, signFromSlug, signSlug } from "@/lib/evergreen";
import { pageMeta } from "@/lib/meta";
import { type YearEvent, yearEvents } from "@/lib/yearly";

export function generateStaticParams() {
  return SIGNS.map((s) => ({ sign: signSlug(s) }));
}

export async function generateMetadata({ params }: PageProps<"/horoscope/[sign]/2027">) {
  const slug = (await params).sign;
  const text = (await getTexts("yearly-2027"))[slug];
  return text ? pageMeta(`/horoscope/${slug}/2027`, text.title, text.description) : {};
}

const MONTHS_HEADING = "Month by month";

// The year month by month: that month's exact dates from the engine, then the written text for this sign.
function MonthByMonth({ sign, months, events }: { sign: string; months: Record<string, string>; events: YearEvent[] | null }) {
  return (
    <>
      <p>Every date below is calculated for {sign}, in US Eastern time.</p>
      <div className="not-prose grid gap-4">
        {MONTHS.map((m, i) => (
          <section key={m} aria-labelledby={`${m}-2027`} className="rounded-2xl border border-border bg-surface p-5">
            <h3 id={`${m}-2027`} className="scroll-mt-32 font-display text-lg font-semibold capitalize">{m} 2027</h3>
            <p className="mt-2">{months[m]}</p>
            {events ? (
              <ul className="mt-3 grid gap-1 border-t border-border pt-3 text-sm text-muted">
                {events.filter((e) => e.month === i + 1).map((e) => (
                  <li key={e.utc + e.text} className="flex gap-3">
                    <span className="w-12 shrink-0 font-medium text-text">{e.day}</span>
                    <span>{e.text}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </div>
    </>
  );
}

export default async function Yearly({ params }: PageProps<"/horoscope/[sign]/2027">) {
  const slug = (await params).sign;
  const sign = signFromSlug(slug);
  const text = (await getTexts("yearly-2027"))[slug];
  if (!sign || !text) notFound();
  let events: YearEvent[] | null = null;
  try {
    events = yearEvents(await getAlmanac(), sign);
  } catch (e) {
    console.error("Almanac unavailable", e);
  }
  const items = events?.filter((e) => e.key) ?? null;
  const signs = await getTexts("signs");
  const f = SIGN_FACTS[sign];
  const related = [
    { href: `/horoscope/${slug}`, label: `${sign} horoscope today` },
    ...(signs[slug] ? [{ href: `/signs/${slug}`, label: signs[slug].title }] : []),
  ];

  return (
    <EvergreenArticle
      path={`/horoscope/${slug}/2027`}
      text={text}
      kicker={`${f.element} · ${f.modality} · ruled by ${f.ruler}`}
      related={related}
      top={<div className="not-prose"><SignSwitcher current={sign} suffix="/2027" /></div>}
      meta={
        <>
        <div className="not-prose mb-4"><HoroscopeTabs slug={slug} current="2027" /></div>
        <p className="text-[0.9375rem] text-muted">
          Know your rising sign? Read that sign&apos;s year too: its houses fit your own chart more closely.{" "}
          <Link href="/calculators/rising-sign">Find your rising sign</Link>.
        </p>
        </>
      }
      after={text.months ? { heading: MONTHS_HEADING, content: <MonthByMonth sign={sign} months={text.months} events={events} /> } : undefined}
      facts={
        <FactsBox title={`${sign} in 2027: the dates`} note={`Houses counted from ${sign} as your 1st house (solar houses).`}>
          {items ? (
            <ul>
              {items.map((i) => (
                <li key={i.utc + i.text}>
                  <strong>{formatEt(i.utc)}</strong>: {i.text}
                </li>
              ))}
            </ul>
          ) : (
            <Unavailable />
          )}
        </FactsBox>
      }
    />
  );
}
