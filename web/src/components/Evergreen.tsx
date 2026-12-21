import Link from "next/link";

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
export function TextBody({ body }: { body: string }) {
  const blocks = body.trim().split(/\n\s*\n/);
  return (
    <>
      {blocks.map((b, i) => {
        if (b.startsWith("## ")) return <h2 key={i}>{b.slice(3).trim()}</h2>;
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

export type RelatedLink = { href: string; label: string };

export function EvergreenArticle({
  path,
  text,
  kicker,
  facts,
  related,
  published,
}: {
  path: string;
  text: EvergreenText;
  published?: string;
  kicker?: string;
  facts?: React.ReactNode;
  related: RelatedLink[];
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
      {kicker ? <p className="text-sm text-muted">{kicker}</p> : null}
      <h1>{text.title}</h1>
      <p className="lead">{text.description}</p>
      {facts}
      <TextBody body={text.body} />
      <p className="text-sm text-muted">Written with AI help and reviewed against our own calculations. {published && published !== text.updated ? <>Published {published}. </> : null}Updated {text.updated}.</p>
      {related.length ? (
        <>
          <h2>Keep reading</h2>
          <ul>
            {related.map((r) => (
              <li key={r.href}>
                <Link href={r.href}>{r.label}</Link>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </Prose>
  );
}

// The computed block: real dates from the engine, never from the text.
export function FactsBox({ title, children, note, times = true }: { title: string; children: React.ReactNode; note?: React.ReactNode; times?: boolean }) {
  return (
    <section className="not-prose my-6 rounded-2xl border border-border bg-surface p-5">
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

// A hub page: lists approved pages only. With none approved the hub itself is a 404.
export function Hub({ title, lead, groups }: { title: string; lead: string; groups: { heading?: string; links: RelatedLink[] }[] }) {
  return (
    <Prose>
      <h1>{title}</h1>
      <p className="lead">{lead}</p>
      {groups
        .filter((g) => g.links.length)
        .map((g, i) => (
          <section key={g.heading ?? i}>
            {g.heading ? <h2>{g.heading}</h2> : null}
            <ul>
              {g.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href}>{l.label}</Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
    </Prose>
  );
}
