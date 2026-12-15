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

// Search engines and AI answer engines are welcome; the API is not for crawling.
export default function robots(): MetadataRoute.Robots {
  if (!INDEXABLE) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: ["/api/"] },
      { userAgent: AI_CRAWLERS, allow: "/", disallow: ["/api/"] },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
