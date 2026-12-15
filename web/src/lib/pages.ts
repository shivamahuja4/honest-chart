// Registry of every static page: drives the sitemap and keeps real modified dates.
// Update `updated` when a page's content changes. Every new page set gets its own child sitemap.
export type StaticPage = { path: string; title: string; updated: string };

export const STATIC_PAGES: StaticPage[] = [
  { path: "/", title: "Home", updated: "2026-12-15" },
  { path: "/today", title: "Today's sky", updated: "2026-12-15" },
  { path: "/birth-chart", title: "Birth chart", updated: "2026-12-15" },
  { path: "/how-we-calculate", title: "How we calculate", updated: "2026-12-15" },
  { path: "/about", title: "About", updated: "2026-12-15" },
  { path: "/contact", title: "Contact", updated: "2026-12-15" },
  { path: "/privacy", title: "Privacy", updated: "2026-12-15" },
  { path: "/terms", title: "Terms", updated: "2026-12-15" },
];

// Child sitemaps listed in the sitemap index. Add one entry per page set (signs, placements, ...).
export const SITEMAPS = [{ path: "/sitemaps/pages.xml", pages: STATIC_PAGES }];
