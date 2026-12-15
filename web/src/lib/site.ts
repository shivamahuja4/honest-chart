// One place for site-wide facts. Set NEXT_PUBLIC_SITE_URL in Vercel once the domain is registered.
export const SITE = {
  name: "Honest Chart",
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "https://thehonestchart.com").replace(/\/$/, ""),
  tagline: "Your birth chart, calculated carefully and explained like a friend.",
  description:
    "Free, accurate Western astrology: your birth chart, Big Three and daily horoscope, with every calculation explained.",
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "hello@thehonestchart.com",
  sourceUrl: "https://github.com/shivamahuja4/honest-chart",
} as const;

export const absoluteUrl = (path: string) => `${SITE.url}${path === "/" ? "" : path}`;
