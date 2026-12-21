import { cacheLife, cacheTag } from "next/cache";

import { EVERGREEN_TAG } from "./evergreen";

// Blog posts: written, reviewed and approved by the scheduled blog run in the private content repo (blog/<slug>.json),
// published by its build as one blog.json. Same publishing rule as the evergreen sets: only approved posts exist,
// anything else is a 404, never linked and never in a sitemap.
//
// Cost guard: the URL pattern is /blog/<slug> for approved posts only, capped at BLOG_MAX. Posts never give dates,
// times or degrees in their text; a post names sky events by slug in `events` and the site shows their real
// times from the engine almanac.

export const BLOG_MAX = 1000;
export const BLOG_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+){1,11}$/;

export type BlogPost = {
  slug: string;
  title: string;
  description: string;
  body: string;
  published: string;
  updated: string;
  events: string[];
};

const CONTENT_URL = (process.env.CONTENT_URL ?? "https://honest-chart-content.vercel.app").replace(/\/$/, "");
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// Approved posts, newest first. Cached under the evergreen tag, which the daily cron marks stale.
export async function getPosts(): Promise<BlogPost[]> {
  "use cache";
  cacheTag(EVERGREEN_TAG);
  try {
    const r = await fetch(`${CONTENT_URL}/blog.json`);
    if (r.status === 404) {
      cacheLife({ stale: 300, revalidate: 31_536_000, expire: 31_536_000 });
      return [];
    }
    if (!r.ok) throw new Error(`Content site answered ${r.status} for blog.json`);
    const doc: Record<string, Partial<BlogPost> & { status?: string }> = await r.json();
    const posts = Object.entries(doc)
      .filter(([slug, p]) => BLOG_SLUG.test(slug) && p.status === "approved" && p.title && p.description && p.body &&
        DATE.test(p.published ?? "") && DATE.test(p.updated ?? ""))
      .map(([slug, p]) => ({ slug, title: p.title!, description: p.description!, body: p.body!, published: p.published!,
        updated: p.updated!, events: Array.isArray(p.events) ? p.events.filter((e) => typeof e === "string") : [] }))
      .sort((a, b) => b.published.localeCompare(a.published) || a.slug.localeCompare(b.slug));
    if (posts.length > BLOG_MAX) console.error(`blog.json has ${posts.length} approved posts; only ${BLOG_MAX} are published`);
    cacheLife({ stale: 300, revalidate: 31_536_000, expire: 31_536_000 }); // no timer: the daily cron rebuilds it
    return posts.slice(0, BLOG_MAX);
  } catch (e) {
    console.error("Blog posts unavailable", e);
    cacheLife({ stale: 30, revalidate: 60, expire: 300 });
    return [];
  }
}

export const BLOG_SITEMAP = "/sitemaps/blog.xml";

// The blog hub plus every approved post, with real modified dates. Empty when nothing is approved.
export async function blogSitemapPages(): Promise<{ path: string; title: string; updated: string }[]> {
  const posts = await getPosts();
  if (!posts.length) return [];
  const pages = posts.map((p) => ({ path: `/blog/${p.slug}`, title: p.title, updated: p.updated }));
  return [{ path: "/blog", title: "Blog", updated: pages.map((p) => p.updated).sort().at(-1)! }, ...pages];
}

// About 220 words a minute, rounded up, never under one minute.
export function readingMinutes(body: string): number {
  return Math.max(1, Math.ceil(body.trim().split(/\s+/).length / 220));
}

// "Dec 21, 2026" for a YYYY-MM-DD date (a calendar date, so no time zone shift).
export function formatPostDate(date: string): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}
