import Link from "next/link";
import { notFound } from "next/navigation";

import { BlogBrowser } from "@/components/BlogBrowser";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { NextStep } from "@/components/Evergreen";
import { formatPostDate, getPosts, readingMinutes } from "@/lib/blog";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta("/blog", "Astrology, explained: the Stars Explained blog", "Plain-spoken posts on the sky right now, birth chart basics and what each placement means, checked against our own calculations.");

export default async function BlogHub() {
  const posts = await getPosts();
  if (!posts.length) notFound();
  const cards = posts.map((p) => ({
    slug: p.slug,
    title: p.title,
    description: p.description,
    date: p.published,
    dateLabel: formatPostDate(p.published),
    minutes: readingMinutes(p.body),
  }));
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Breadcrumbs trail={[{ href: "/blog", label: "Blog" }]} />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-display text-4xl font-semibold leading-tight">The Stars Explained blog</h1>
          <p className="mt-3 text-lg text-muted">The sky right now and birth chart basics, explained like a friend.</p>
        </div>
        <Link href="/blog/feed.xml" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-4 text-[0.9375rem] hover:bg-surface-2">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M4 11a9 9 0 0 1 9 9M4 4a16 16 0 0 1 16 16" />
            <circle cx="5" cy="19" r="1" />
          </svg>
          RSS feed
        </Link>
      </div>
      <BlogBrowser posts={cards} />
      <div className="max-w-3xl">
        <NextStep />
      </div>
    </div>
  );
}
