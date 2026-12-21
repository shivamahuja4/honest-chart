import { notFound } from "next/navigation";

import { Hub } from "@/components/Evergreen";
import { getPosts } from "@/lib/blog";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta("/blog", "Astrology, explained: the Stars Explained blog", "Plain-spoken posts on the sky right now, birth chart basics and what each placement means, checked against our own calculations.");

export default async function BlogHub() {
  const posts = await getPosts();
  if (!posts.length) notFound();
  return (
    <Hub
      title="The Stars Explained blog"
      lead="The sky right now and birth chart basics, explained like a friend."
      groups={[{ links: posts.map((p) => ({ href: `/blog/${p.slug}`, label: p.title })) }]}
    />
  );
}
