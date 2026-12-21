import Link from "next/link";
import { notFound } from "next/navigation";

import { EvergreenArticle, FactsBox, Unavailable } from "@/components/Evergreen";
import { getPosts } from "@/lib/blog";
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

  return (
    <EvergreenArticle
      path={`/blog/${slug}`}
      text={post}
      published={post.published}
      kicker="Stars Explained blog"
      related={[...others.map((p) => ({ href: `/blog/${p.slug}`, label: p.title })), { href: "/blog", label: "All posts" }]}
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
  );
}
