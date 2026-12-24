import type { NextConfig } from "next";

// The browser talks only to this site; /api/engine/* is proxied to the chart engine, so birth data travels
// in POST bodies to one origin and the engine needs no CORS.
// No silent fallback on Vercel: a build without ENGINE_URL would proxy to localhost and every chart would fail.
if (process.env.VERCEL && !process.env.ENGINE_URL) throw new Error("ENGINE_URL is not set for this Vercel build");
const ENGINE_URL = (process.env.ENGINE_URL ?? "http://127.0.0.1:8000").replace(/\/$/, "");

const nextConfig: NextConfig = {
  // The old Vercel address served a full copy of the site. Send visitors and crawlers to the real domain; /api/* is
  // left alone so Vercel Cron and anything else that calls the deployment address keep working.
  async redirects() {
    return [
      {
        source: "/:path((?!api/).*)",
        has: [{ type: "host", value: "honest-chart.vercel.app" }],
        destination: "https://starsexplained.com/:path",
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return [{ source: "/api/engine/:path*", destination: `${ENGINE_URL}/api/:path*` }];
  },
  async headers() {
    // The service worker must be re-checked on every visit so a fix reaches installed copies quickly.
    return [{ source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
