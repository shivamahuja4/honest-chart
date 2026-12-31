import Image from "next/image";
import Link from "next/link";

import { CompatibilityPicker } from "@/components/CompatibilityPicker";
import { JsonLd } from "@/components/JsonLd";
import { MyChartTeaser } from "@/components/MyChartTeaser";
import { MySign } from "@/components/MySign";
import { formatPostDate, getPosts, readingMinutes } from "@/lib/blog";
import { SIGN_GLYPHS, SIGNS } from "@/lib/chart";
import { getTexts, signSlug } from "@/lib/evergreen";
import { pageMeta } from "@/lib/meta";
import { SITE } from "@/lib/site";

export const metadata = pageMeta("/", `${SITE.name}: free, accurate birth charts`, SITE.description);

const PROMISES = [
  {
    title: "Calculated carefully",
    body: "Planet positions come from the Swiss Ephemeris and are checked against NASA's data in every build. We publish our house system, node type and orbs.",
  },
  {
    title: "Written from the real sky",
    body: "Every horoscope names the actual transits behind it, with times, so you can see why it says what it says.",
  },
  {
    title: "Free, with no tricks",
    body: "No hidden trials, no fear-based upsells, no fake countdowns. Astrology as a lens for reflection, not a verdict.",
  },
];

const card = "group flex h-full flex-col rounded-2xl border border-border bg-surface transition hover:-translate-y-0.5 hover:border-accent hover:shadow-md";

export default async function Home() {
  const [guides, yearly, compatibility, events, posts] = await Promise.all([
    getTexts("signs"),
    getTexts("yearly-2027"),
    getTexts("compatibility"),
    getTexts("events"),
    getPosts(),
  ]);
  // Yearly searches peak from December to January. Move this block down the page, or drop it, once they fade.
  const yearAhead = SIGNS.map((sign) => ({ sign, slug: signSlug(sign) }))
    .filter(({ slug }) => yearly[slug])
    .map((s) => ({ ...s, hook: yearly[s.slug].hook }));
  const explore = [
    { href: "/horoscope", icon: "☉", title: "Daily horoscope", body: "Today and tomorrow for your sign, with the real transits behind it." },
    { href: "/birth-chart", icon: "✶", title: "Free birth chart", body: "Your Sun, Moon and rising sign, a chart wheel and every placement." },
    { href: "/today", icon: "☾", title: "Today's sky", body: "The Moon's sign and phase, and the exact time of every planet move." },
    { href: "/moon", icon: "◑", title: "Moon phase today", body: "How much of the Moon is lit, its sign, and the next full Moon." },
    { href: "/retrograde", icon: "℞", title: "Retrograde now", body: "Is Mercury retrograde? A live answer for every planet, to the minute." },
    { href: "/calculators", icon: "⌖", title: "Calculators", body: "Rising sign, Moon sign, Venus sign, Saturn return, life path and more." },
    ...(Object.keys(compatibility).length ? [{ href: "/compatibility", icon: "♥", title: "Compatibility", body: "How any two Sun signs tend to get along, honestly." }] : []),
    ...(Object.keys(guides).length ? [{ href: "/signs", icon: SIGN_GLYPHS[0], title: "The 12 signs", body: "What each sign is like, and its 2027 yearly horoscope." }] : []),
    ...(Object.keys(events).length ? [{ href: "/events", icon: "◐", title: "Moons and eclipses", body: "Full Moons, eclipses and Mercury retrograde, 2026 to 2028." }] : []),
  ];
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: SITE.name,
          url: SITE.url,
          description: SITE.description,
        }}
      />
      <section className="mx-auto max-w-5xl px-4 pb-10 pt-14 sm:pt-20">
        <h1 className="max-w-3xl font-display text-4xl leading-tight font-semibold sm:text-5xl">
          Your birth chart, calculated carefully and explained like a friend.
        </h1>
        <p className="mt-5 max-w-2xl text-lg text-muted">
          Free Western astrology: your Sun, Moon and rising sign, your full chart and a daily horoscope built from
          what the planets are actually doing today.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/birth-chart"
            className="inline-flex min-h-11 items-center rounded-full bg-accent px-5 font-medium text-accent-text hover:opacity-90"
          >
            Get my birth chart
          </Link>
          <Link href="/horoscope" className="inline-flex min-h-11 items-center rounded-full border border-border px-5 font-medium hover:bg-surface-2">
            Read today&apos;s horoscope
          </Link>
        </div>
      </section>
      <section aria-labelledby="sky-h" className="mx-auto mb-10 max-w-5xl px-4">
        <Link href="/birth-sky" data-theme="dark" className="group relative block overflow-hidden rounded-2xl border border-border bg-bg text-text">
          <Image src="/sky/poster.webp" alt="" width={1600} height={900} unoptimized className="h-72 w-full object-cover sm:h-96" />
          <span className="absolute inset-0 bg-gradient-to-t from-bg via-bg/40 to-transparent" />
          <span className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-4 p-5 sm:p-6">
            <span className="max-w-lg">
              <span id="sky-h" role="heading" aria-level={2} className="block font-display text-2xl font-semibold sm:text-3xl">Stand inside the sky you were born under</span>
              <span className="mt-1 block text-[0.9375rem] text-muted">Look around in 3D, then watch it fold into your birth chart.</span>
            </span>
            <span className="inline-flex min-h-11 items-center rounded-full bg-accent px-5 font-medium text-accent-text group-hover:opacity-90">See it in 3D</span>
          </span>
        </Link>
      </section>
      <section aria-label="Your sign" className="mx-auto mb-10 grid max-w-5xl gap-4 px-4">
        <MyChartTeaser />
        <div className="rounded-2xl border border-border bg-surface p-5">
          <MySign guides={Object.keys(guides)} yearly={Object.keys(yearly)} />
        </div>
      </section>
      {yearAhead.length ? (
        <section aria-labelledby="year-h" className="mx-auto mb-12 max-w-5xl px-4">
          <div className="rounded-2xl border border-accent/40 bg-accent-soft p-5 sm:p-6">
            <h2 id="year-h" className="font-display text-2xl font-semibold">Your 2027 horoscope</h2>
            <p className="mt-1 max-w-2xl text-[0.9375rem] text-muted">
              Love, work and the whole year month by month, with the exact dates for your sign.
            </p>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {yearAhead.map(({ sign, slug, hook }) => (
                <li key={slug}>
                  <Link href={`/horoscope/${slug}/2027`} className="group flex h-full min-h-11 items-start gap-3 rounded-xl border border-border bg-surface px-4 py-3 transition hover:border-accent">
                    <span aria-hidden="true" className="text-xl leading-6 text-accent">{SIGN_GLYPHS[SIGNS.indexOf(sign)]}</span>
                    <span>
                      <span className="block font-medium group-hover:text-accent">{sign} 2027</span>
                      {hook ? <span className="mt-0.5 block text-sm text-muted">{hook}</span> : null}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}
      <section aria-labelledby="explore-h" className="mx-auto mb-12 max-w-5xl px-4">
        <h2 id="explore-h" className="font-display text-2xl font-semibold">Where would you like to begin?</h2>
        <ul className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
          {explore.map((e) => (
            <li key={e.href}>
              <Link href={e.href} className={`${card} p-4 sm:p-5`}>
                <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-soft text-xl text-accent">{e.icon}</span>
                <span className="mt-3 font-display text-lg font-semibold group-hover:text-accent">{e.title}</span>
                <span className="mt-1 text-sm text-muted sm:text-[0.9375rem]">{e.body}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      {Object.keys(compatibility).length ? (
        <section aria-labelledby="match-h" className="mx-auto mb-12 max-w-5xl px-4">
          <div className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
            <h2 id="match-h" className="font-display text-2xl font-semibold">Check a match</h2>
            <p className="mt-1 mb-4 text-[0.9375rem] text-muted">Pick two Sun signs to see where they click and where they rub.</p>
            <CompatibilityPicker live={Object.keys(compatibility)} />
          </div>
        </section>
      ) : null}
      {posts.length ? (
        <section aria-labelledby="blog-h" className="mx-auto mb-12 max-w-5xl px-4">
          <div className="flex items-end justify-between gap-4">
            <h2 id="blog-h" className="font-display text-2xl font-semibold">From the blog</h2>
            <Link href="/blog" className="inline-flex min-h-11 items-center text-[0.9375rem] font-medium text-accent hover:underline">
              All posts <span aria-hidden="true" className="ml-1">→</span>
            </Link>
          </div>
          <ul className="mt-4 grid gap-3 sm:grid-cols-3">
            {posts.slice(0, 3).map((p) => (
              <li key={p.slug}>
                <Link href={`/blog/${p.slug}`} className={`${card} p-5`}>
                  <span className="text-sm text-muted">{formatPostDate(p.published)} · {readingMinutes(p.body)} min read</span>
                  <span className="mt-1 font-display text-lg font-semibold leading-snug group-hover:text-accent">{p.title}</span>
                  <span className="mt-1 line-clamp-3 text-[0.9375rem] text-muted">{p.description}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section aria-label="What makes us different" className="mx-auto grid max-w-5xl gap-4 px-4 sm:grid-cols-3">
        {PROMISES.map((p) => (
          <div key={p.title} className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="font-display text-lg font-semibold">{p.title}</h2>
            <p className="mt-2 text-[0.9375rem] text-muted">{p.body}</p>
          </div>
        ))}
      </section>
    </>
  );
}
