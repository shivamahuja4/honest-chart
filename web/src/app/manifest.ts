import type { MetadataRoute } from "next";

import { SITE } from "@/lib/site";

// Makes the site installable ("Add to Home Screen"). Colours match the light theme tokens in globals.css.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: SITE.name,
    short_name: SITE.name,
    description: SITE.description,
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#fbf8f3",
    theme_color: "#6b3fa0",
    categories: ["lifestyle", "entertainment"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [{ name: "Birth chart", url: "/birth-chart", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] }],
  };
}
