import type { Metadata } from "next";

import { SITE } from "./site";

// Google shows about 60 characters of a title. Past that, the "| Stars Explained" suffix is the part we drop,
// so the words that match the search stay visible.
export const TITLE_MAX = 60;
export const fullTitle = (title: string) => {
  const branded = `${title} | ${SITE.name}`;
  return branded.length <= TITLE_MAX ? branded : title;
};

// Every public page sets title, description, canonical and Open Graph through this.
// The link preview image is the site-wide one (app/opengraph-image.tsx) unless the page's segment has its own
// opengraph-image file: then pass ownImage = true so the file is used (an explicit image here would override it).
export function pageMeta(path: string, title: string, description: string, ownImage = false): Metadata {
  return {
    title: { absolute: fullTitle(title) },
    description,
    alternates: { canonical: path },
    openGraph: {
      title: fullTitle(title),
      description,
      url: path,
      siteName: SITE.name,
      type: "website",
      ...(ownImage ? {} : { images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: SITE.name }] }),
    },
  };
}
