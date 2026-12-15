import type { Metadata } from "next";

import { SITE } from "./site";

// Every public page sets title, description, canonical and Open Graph through this.
export function pageMeta(path: string, title: string, description: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title: `${title} | ${SITE.name}`, description, url: path, siteName: SITE.name, type: "website" },
  };
}
