import { absoluteUrl } from "./site";
import type { StaticPage } from "./pages";

const xml = (body: string) =>
  new Response(`<?xml version="1.0" encoding="UTF-8"?>\n${body}`, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });

export const urlset = (pages: StaticPage[]) =>
  xml(
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages
      .map((p) => `  <url><loc>${absoluteUrl(p.path)}</loc>${p.updated ? `<lastmod>${p.updated}</lastmod>` : ""}</url>`)
      .join("\n")}\n</urlset>`,
  );

export const sitemapIndex = (maps: { path: string; updated: string }[]) =>
  xml(
    `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${maps
      .map((m) => `  <sitemap><loc>${absoluteUrl(m.path)}</loc><lastmod>${m.updated}</lastmod></sitemap>`)
      .join("\n")}\n</sitemapindex>`,
  );
