"use client";

import Link from "next/link";
import { useDeferredValue, useState } from "react";

export type PostCard = { slug: string; title: string; description: string; date: string; dateLabel: string; minutes: number };

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");

function Card({ p, featured = false }: { p: PostCard; featured?: boolean }) {
  return (
    <Link
      href={`/blog/${p.slug}`}
      className={`group flex h-full flex-col rounded-2xl border border-border bg-surface transition hover:-translate-y-0.5 hover:border-accent hover:shadow-md ${featured ? "p-6 sm:p-8" : "p-5"}`}
    >
      {featured ? <span className="mb-2 w-fit rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-text">Latest post</span> : null}
      <span className="text-sm text-muted">
        <time dateTime={p.date}>{p.dateLabel}</time> · {p.minutes} min read
      </span>
      <span className={`mt-1.5 font-display font-semibold leading-snug group-hover:text-accent ${featured ? "text-2xl sm:text-3xl" : "text-xl"}`}>{p.title}</span>
      <span className={`mt-2 text-muted ${featured ? "text-[1.0625rem]" : "line-clamp-3 text-[0.9375rem]"}`}>{p.description}</span>
      <span className="mt-auto pt-4 text-[0.9375rem] font-medium text-accent">
        Read the post <span aria-hidden="true" className="inline-block transition group-hover:translate-x-1">→</span>
      </span>
    </Link>
  );
}

// The blog index: newest post up top, the rest as cards, and a search box that filters as you type.
export function BlogBrowser({ posts }: { posts: PostCard[] }) {
  const [query, setQuery] = useState("");
  const q = norm(useDeferredValue(query).trim());
  const words = q.split(/\s+/).filter(Boolean);
  const shown = words.length ? posts.filter((p) => words.every((w) => norm(`${p.title} ${p.description}`).includes(w))) : posts;
  const [first, ...rest] = shown;

  return (
    <div>
      <div className="relative mt-6">
        <label htmlFor="blog-search" className="sr-only">Search the blog</label>
        <svg aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" />
        </svg>
        <input
          id="blog-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search posts: rising sign, Mercury, 2027…"
          className="min-h-12 w-full rounded-full border border-border bg-surface pl-11 pr-4 text-base placeholder:text-muted"
        />
      </div>
      <p className="mt-3 text-sm text-muted" role="status" aria-live="polite">
        {words.length ? `${shown.length} of ${posts.length} posts match` : `${posts.length} posts`}
      </p>

      {shown.length ? (
        <>
          {!words.length && first ? (
            <div className="mt-4">
              <Card p={first} featured />
            </div>
          ) : null}
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {(words.length ? shown : rest).map((p) => (
              <li key={p.slug}>
                <Card p={p} />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="mt-6 rounded-2xl border border-dashed border-border p-6 text-center">
          <p className="font-medium">No posts match &ldquo;{query}&rdquo; yet.</p>
          <button type="button" onClick={() => setQuery("")} className="mt-3 min-h-11 rounded-full border border-border px-4 text-[0.9375rem] hover:bg-surface-2">
            Show all posts
          </button>
        </div>
      )}
    </div>
  );
}
