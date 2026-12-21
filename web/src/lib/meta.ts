import type { Metadata } from "next";

import { SITE } from "./site";

// Every public page sets title, description, canonical and Open Graph through this.
// The link preview image is the site-wide one (app/opengraph-image.tsx) unless the page's segment has its own
// opengraph-image file: then pass ownImage = true so the file is used (an explicit image here would override it).
export function pageMeta(path: string, title: string, description: string, ownImage = false): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: `${title} | ${SITE.name}`,
      description,
      url: path,
      siteName: SITE.name,
      type: "website",
      ...(ownImage ? {} : { images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: SITE.name }] }),
    },
  };
}
