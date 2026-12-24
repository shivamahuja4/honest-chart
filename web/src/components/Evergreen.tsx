import Link from "next/link";

import { type Crumb, Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { Prose } from "@/components/Prose";
import type { EvergreenText } from "@/lib/evergreen";
import { SITE, absoluteUrl } from "@/lib/site";

// Internal links inside a text: [label](/path). Only paths on this site are turned into links; anything else
// stays plain text, so the content repo can never add an outside link or HTML.
const LINK = /\[([^\]\n]+)\]\((\/[a-z0-9\-/]*)\)/g;
function Inline({ text }: { text: string }) {
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(LINK)) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    parts.push(<Link key={m.index} href={m[2]}>{m[1]}</Link>);
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}

// Body texts are plain text from the content repo: blank lines between paragraphs, "## " for a subheading,
// "- " for list items, [label](/path) for a link to another page here. No HTML is ever rendered from the content repo.
// Anchor for a subheading, so the contents list can jump to it and readers can link to a section.
export const headingId = (h: string) =>
  h.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "section";

export function headings(body: string): { id: string; text: string }[] {
  return body.trim().split(/\n\s*\n/).filter((b) => b.startsWith("## ")).map((b) => {
    const text = b.slice(3).trim();
    return { id: headingId(text), text };
  });
}

export function TextBody({ body }: { body: string }) {
  const blocks = body.trim().split(/\n\s*\n/);
  return (
    <>
      {blocks.map((b, i) => {
        if (b.startsWith("## ")) {
          const h = b.slice(3).trim();
          return <h2 key={i} id={headingId(h)} className="scroll-mt-32">{h}</h2>;
        }
        const lines = b.split("\n");
        if (lines.every((l) => l.startsWith("- ")))
          return (
            <ul key={i}>
              {lines.map((l, j) => (
                <li key={j}><Inline text={l.slice(2)} /></li>
              ))}
            </ul>
          );
        return <p key={i}><Inline text={b.replace(/\n/g, " ")} /></p>;
      })}
    </>
  );
}

export type RelatedLink = { href: string; label: string; description?: string; meta?: string };

// A collapsible "In this article" list, for texts with three or more sections.
// `extra` names sections the page adds after the text.
function Contents({ body, extra = [] }: { body: string; extra?: string[] }) {
  const list = [...headings(body), ...extra.map((text) => ({ id: headingId(text), text }))];
  if (list.length < 3) return null;
  return (
    <details open className="not-prose my-6 rounded-2xl border border-border bg-surface p-4 [&[open]>summary_.chev]:rotate-90">
      <summary className="flex min-h-8 cursor-pointer list-none items-center gap-2 font-medium [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="chev inline-block text-accent transition-transform">›</span>
        In this article
        <span className="text-sm font-normal text-muted">({list.length} sections)</span>
      </summary>
      <ol className="mt-2 grid gap-0.5 pl-5 text-[0.9375rem]">
        {list.map((h, i) => (
          <li key={h.id}>
            <a href={`#${h.id}`} className="inline-block py-1 text-muted hover:text-text hover:underline">
              <span className="mr-2 text-accent">{i + 1}.</span>{h.text}
            </a>
          </li>
        ))}
      </ol>
    </details>
  );
}

// Related reading as cards when there are descriptions, as a plain list otherwise.
export function RelatedCards({ links, heading = "Keep reading" }: { links: RelatedLink[]; heading?: string }) {
  if (!links.length) return null;
  const cards = links.filter((l) => l.description);
  const plain = links.filter((l) => !l.description);
  return (
    <section className="not-prose mt-10">
      <h2 className="font-display text-xl font-semibold">{heading}</h2>
      {cards.length ? (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {cards.map((r) => (
            <li key={r.href}>
              <Link href={r.href} className="group flex h-full flex-col rounded-2xl border border-border bg-surface p-4 transition hover:-translate-y-0.5 hover:border-accent hover:shadow-md">
                {r.meta ? <span className="text-xs text-muted">{r.meta}</span> : null}
                <span className="mt-1 font-display text-lg font-semibold leading-snug group-hover:text-accent">{r.label}</span>
                <span className="mt-1 line-clamp-3 text-sm text-muted">{r.description}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      {plain.length ? (
        <ul className="mt-4 flex flex-wrap gap-2">
          {plain.map((r) => (
            <li key={r.href}>
              <Link href={r.href} className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-[0.9375rem] hover:bg-surface-2">
                {r.label} <span aria-hidden="true" className="ml-1.5 text-accent">→</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

// The next step after any article: the free chart, or today's horoscope.
export function NextStep() {
  return (
    <section className="not-prose mt-10 rounded-2xl border border-accent/40 bg-accent-soft p-5 sm:p-6">
      <h2 className="font-display text-xl font-semibold">See it in your own chart</h2>
      <p className="mt-1 text-[0.9375rem] text-muted">
        Your Sun sign is one piece. Your free birth chart shows your Moon, rising sign and every planet, explained.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href="/birth-chart" className="inline-flex min-h-11 items-center rounded-full bg-accent px-5 font-medium text-accent-text hover:opacity-90">
          Get my free birth chart
        </Link>
        <Link href="/horoscope" className="inline-flex min-h-11 items-center rounded-full border border-border bg-surface px-5 font-medium hover:bg-surface-2">
          Today&apos;s horoscope
        </Link>
      </div>
    </section>
  );
}

export function EvergreenArticle({
  path,
  text,
  kicker,
  facts,
  related,
  published,
  crumbs,
  meta,
  top,
  after,
}: {
  path: string;
  text: EvergreenText;
  published?: string;
  kicker?: string;
  facts?: React.ReactNode;
  related: RelatedLink[];
  crumbs?: Crumb[];
  meta?: React.ReactNode;
  top?: React.ReactNode; // above the heading, such as the sign switcher
  after?: { heading: string; content: React.ReactNode }; // one more section below the text
}) {
  return (
    <Prose adSlot={`evergreen${path.replace(/\//g, "-")}`}>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": published ? "BlogPosting" : "Article",
          headline: text.title,
          description: text.description,
          url: absoluteUrl(path),
          ...(published ? { datePublished: published } : {}),
          dateModified: text.updated,
          publisher: { "@type": "Organization", name: SITE.name, url: SITE.url },
        }}
      />
      {top}
      {crumbs ? <Breadcrumbs trail={crumbs} /> : kicker ? <p className="text-sm text-muted">{kicker}</p> : null}
      <h1>{text.title}</h1>
      <p className="lead">{text.description}</p>
      {meta}
      <Contents body={text.body} extra={after ? [after.heading] : []} />
      {facts}
      <TextBody body={text.body} />
      {after ? (
        <>
          <h2 id={headingId(after.heading)} className="scroll-mt-32">{after.heading}</h2>
          {after.content}
        </>
      ) : null}
      <p className="text-sm text-muted">Written with AI help and reviewed against our own calculations. {published && published !== text.updated ? <>Published {published}. </> : null}Updated {text.updated}.</p>
      <NextStep />
      <RelatedCards links={related} />
    </Prose>
  );
}

// The computed block: real dates from the engine, never from the text.
export function FactsBox({ title, children, note, times = true }: { title: string; children: React.ReactNode; note?: React.ReactNode; times?: boolean }) {
  return (
    <section className="my-6 rounded-2xl border border-border bg-surface p-5">
      <h2 className="!mt-0 font-display text-xl font-semibold">{title}</h2>
      <div className="mt-3 text-[0.9375rem]">{children}</div>
      <p className="mt-3 text-sm text-muted">
        {note ? <>{note} </> : null}{times ? "Times in US Eastern time, from our own ephemeris calculations. " : null}
        <Link href="/how-we-calculate" className="underline">How we calculate</Link>
      </p>
    </section>
  );
}

export function Unavailable() {
  return (
    <p className="text-muted" role="status">
      The dates for this page are being calculated. Please check back in a minute.
    </p>
  );
}

// A hub page: lists approved pages only. With none approved the hub itself is a 404. Groups with headings get a
// jump list on top, so long hubs (12 signs of pairs) are quick to scan.
export function Hub({ title, lead, groups, path, intro }: { title: string; lead: string; groups: { heading?: string; links: RelatedLink[] }[]; path?: string; intro?: React.ReactNode }) {
  const shown = groups.filter((g) => g.links.length);
  const jump = shown.length > 3 && shown.every((g) => g.heading);
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      {path ? <Breadcrumbs trail={[{ href: path, label: title }]} /> : null}
      <h1 className="font-display text-4xl font-semibold leading-tight">{title}</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">{lead}</p>
      {intro}
      {jump ? (
        <nav aria-label="Jump to" className="mt-6 flex flex-wrap gap-2">
          {shown.map((g) => (
            <a key={g.heading} href={`#${headingId(g.heading!)}`} className="inline-flex min-h-10 items-center rounded-full border border-border px-3.5 text-[0.9375rem] hover:bg-surface-2">
              {g.heading}
            </a>
          ))}
        </nav>
      ) : null}
      {shown.map((g, i) => (
        <section key={g.heading ?? i} className="mt-8">
          {g.heading ? <h2 id={headingId(g.heading)} className="scroll-mt-32 font-display text-2xl font-semibold">{g.heading}</h2> : null}
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {g.links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="group flex h-full min-h-12 items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3 text-[0.9375rem] transition hover:border-accent hover:bg-surface-2">
                  <span className="group-hover:text-accent">{l.label}</span>
                  <span aria-hidden="true" className="text-accent transition group-hover:translate-x-0.5">→</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
