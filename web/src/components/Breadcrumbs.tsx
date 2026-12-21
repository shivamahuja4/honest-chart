import Link from "next/link";

import { JsonLd } from "@/components/JsonLd";
import { absoluteUrl } from "@/lib/site";

export type Crumb = { href: string; label: string };

// "Home / Blog / This post": shows where you are and gives search engines the same trail.
export function Breadcrumbs({ trail }: { trail: Crumb[] }) {
  const all = [{ href: "/", label: "Home" }, ...trail];
  return (
    <nav aria-label="Breadcrumb" className="not-prose mb-4 text-sm text-muted">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: all.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.label, item: absoluteUrl(c.href) })),
        }}
      />
      <ol className="flex flex-wrap items-center gap-x-1.5">
        {all.map((c, i) => (
          <li key={c.href} className="flex items-center gap-x-1.5">
            {i > 0 ? <span aria-hidden="true">/</span> : null}
            {i === all.length - 1 ? (
              <span aria-current="page" className="line-clamp-1">{c.label}</span>
            ) : (
              <Link href={c.href} className="hover:text-text hover:underline">{c.label}</Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
