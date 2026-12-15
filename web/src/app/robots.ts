import type { MetadataRoute } from "next";

import { absoluteUrl } from "@/lib/site";

// Search engines and AI answer engines are welcome; the API is not for crawling.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/"] }],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
