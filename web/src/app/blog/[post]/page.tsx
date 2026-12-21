import Link from "next/link";
import { notFound } from "next/navigation";

import { EvergreenArticle, FactsBox, Unavailable } from "@/components/Evergreen";
import { ReadingProgress } from "@/components/ReadingProgress";
import { ShareButton } from "@/components/ShareButton";
import { formatPostDate, getPosts, readingMinutes } from "@/lib/blog";
import { type SkyEvent, formatEt, getAlmanac, getTexts, skyEvents } from "@/lib/evergreen";
import { pageMeta } from "@/lib/meta";

// Post slugs come from the approved posts at build time. A post approved after the build renders on its first
// visit (after the daily cron marks the posts stale); an unknown slug is a 404.
export async function generateStaticParams() {
  const posts = await getPosts();
  return posts.length ? posts.map((p) => ({ post: p.slug })) : [{ post: "none" }];
}

export async function generateMetadata({ params }: PageProps<"/blog/[post]">) {
  const slug = (await params).post;
  const post = (await getPosts()).find((p) => p.slug === slug);
  return post ? pageMeta(`/blog/${slug}`, post.title, post.description) : {};
}

// The sky events a post is about, with their real times from the engine (a Mercury retrograde shows the time it
// turns retrograde). Unknown slugs are dropped.
async function postEvents(slugs: string[]): Promise<SkyEvent[] | null> {
  if (!slugs.length) return [];
  try {
    const all = skyEvents(await getAlmanac());
    return all.filter((e) => slugs.includes(e.slug)); // in date order
  } catch (e) {
    console.error("Almanac unavailable", e);
    return null;
  }
}

export default async function BlogPostPage({ params }: PageProps<"/blog/[post]">) {
  const slug = (await params).post;
  const posts = await getPosts();
  const post = posts.find((p) => p.slug === slug);
  if (!post) notFound();
  const [events, eventTexts] = await Promise.all([postEvents(post.events), getTexts("events")]);
  const others = posts.filter((p) => p.slug !== slug).slice(0, 4);
  const path = `/blog/${slug}`;

  return (
    <>
    <ReadingProgress />
    <EvergreenArticle
      path={path}
      text={post}
      published={post.published}
      crumbs={[{ href: "/blog", label: "Blog" }, { href: path, label: post.title }]}
      meta={
        <div className="not-prose mb-6 flex flex-wrap items-center justify-between gap-3 border-y border-border py-3">
          <p className="text-sm text-muted">
            <time dateTime={post.published}>{formatPostDate(post.published)}</time>
            <span aria-hidden="true"> · </span>
            {readingMinutes(post.body)} min read
          </p>
          <ShareButton title={post.title} path={path} />
        </div>
      }
      related={[
        ...others.map((p) => ({ href: `/blog/${p.slug}`, label: p.title, description: p.description, meta: `${readingMinutes(p.body)} min read` })),
        { href: "/blog", label: "All posts" },
      ]}
      facts={
        post.events.length ? (
          <FactsBox title="The dates">
            {events ? (
              <ul>
                {events.map((e) => (
                  <li key={e.slug}>
                    {eventTexts[e.slug] ? <Link href={`/events/${e.slug}`}>{e.title}</Link> : e.title}: {formatEt(e.utc)}
                  </li>
                ))}
              </ul>
            ) : (
              <Unavailable />
            )}
          </FactsBox>
        ) : null
      }
    />
    </>
  );
}
