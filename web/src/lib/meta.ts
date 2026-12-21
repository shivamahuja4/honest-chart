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
export function pageMeta(path: string, title: string, description: string): Metadata {
  return {
    title: { absolute: fullTitle(title) },
    description,
    alternates: { canonical: path },
    openGraph: { title: fullTitle(title), description, url: path, siteName: SITE.name, type: "website" },
  };
}
