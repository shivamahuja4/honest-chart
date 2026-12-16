// One place for site-wide facts. Set NEXT_PUBLIC_SITE_URL in Vercel once the domain is registered.
export const SITE = {
  name: "Stars Explained",
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "https://starsexplained.com").replace(/\/$/, ""),
  tagline: "Your birth chart, calculated carefully and explained like a friend.",
  description:
    "Free, accurate Western astrology: your birth chart, Big Three and daily horoscope, with every calculation explained.",
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "hello@starsexplained.com",
  sourceUrl: "https://github.com/shivamahuja4/honest-chart",
} as const;

export const absoluteUrl = (path: string) => `${SITE.url}${path === "/" ? "" : path}`;

// Search engines index the site only once this is "true" (set it when the real domain goes live), so the
// temporary vercel.app address never competes with the final domain.
export const INDEXABLE = process.env.NEXT_PUBLIC_ALLOW_INDEXING === "true";
