import type { MetadataRoute } from "next";

import { INDEXABLE, absoluteUrl } from "@/lib/site";

// AI search and answer crawlers, named so that a crawler which only reads its own group still finds a welcome.
// Being cited in AI answers is one of our traffic channels (see docs/PLAN.md).
const AI_CRAWLERS = [
  "OAI-SearchBot", "ChatGPT-User", "GPTBot",
  "Claude-SearchBot", "Claude-User", "ClaudeBot",
  "PerplexityBot", "Perplexity-User",
  "Google-Extended", "Applebot-Extended", "Bingbot", "DuckAssistBot", "MistralAI-User",
];

// Next.js preloads each link it shows as <page>?_rsc=<hash>: data for faster clicks, not a page. Google's crawl stats
// (16 to 27 Dec 2026) had 82% of its 2.75K requests on such files. Every page's text is in its own HTML, so crawlers
// lose nothing by skipping them.
const DISALLOW = ["/api/", "/*?_rsc=", "/*&_rsc="];

// Search engines and AI answer engines are welcome; the API and the preload data are not for crawling.
export default function robots(): MetadataRoute.Robots {
  if (!INDEXABLE) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: DISALLOW },
      { userAgent: AI_CRAWLERS, allow: "/", disallow: DISALLOW },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
