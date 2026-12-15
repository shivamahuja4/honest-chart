import type { NextConfig } from "next";

// The browser talks only to this site; /api/engine/* is proxied to the chart engine, so birth data travels
// in POST bodies to one origin and the engine needs no CORS.
const ENGINE_URL = (process.env.ENGINE_URL ?? "http://127.0.0.1:8000").replace(/\/$/, "");

const nextConfig: NextConfig = {
  async rewrites() {
    return [{ source: "/api/engine/:path*", destination: `${ENGINE_URL}/api/:path*` }];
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
