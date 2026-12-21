import { getPosts } from "@/lib/blog";
import { SITE, absoluteUrl } from "@/lib/site";

// llms.txt (https://llmstxt.org): a short, plain map of the site for AI assistants and answer engines.
// Lists sections and hubs only; the sitemaps list every page.
export async function GET() {
  const posts = (await getPosts()).slice(0, 20);
  const link = (path: string, label: string, note: string) => `- [${label}](${absoluteUrl(path)}): ${note}`;
  const body = `# ${SITE.name}

> ${SITE.description} Western (tropical) astrology. Every date, time and position is calculated by our own engine
> (Swiss Ephemeris, checked against NASA JPL and Astro.com reference charts); times are given in US Eastern time.

Astrology here is a lens for reflection, not prediction. Texts are written with AI help and checked against our
calculations.

## Tools
${link("/birth-chart", "Birth chart calculator", "free natal chart with Big Three, houses (Placidus default) and aspects; works without a birth time")}
${link("/calculators", "Astrology calculators", "rising sign, Moon sign, Venus, Mars, North Node, Chiron, Lilith, Saturn return and more")}
${link("/moon", "Moon phase today", "current phase and how much is lit; month-by-month Moon calendars 2026 to 2028")}
${link("/retrograde", "Retrograde planets now", "which planets are retrograde today, when each turns direct, and every retrograde 2026 to 2028")}
${link("/zodiac-sign-dates", "Zodiac sign dates", "the real dates the Sun enters each sign, 2026 to 2028")}

## Horoscopes and sky
${link("/today", "Today's sky", "the day's real transits, ingresses and lunar phase")}
${link("/horoscope", "Daily horoscopes", "today and tomorrow for each Sun sign, built from that day's real sky")}
${link("/events", "Sky events 2026 to 2028", "full Moons, eclipses and Mercury retrogrades with exact times")}

## Guides
${link("/signs", "Zodiac signs", "a guide to each sign and 2027 yearly horoscopes")}
${link("/compatibility", "Sign compatibility", "all 78 Sun sign pairings")}
${link("/blog", "Blog", "astrology explained in plain words")}
${link("/how-we-calculate", "How we calculate", "zodiac, house systems, orbs and how we test accuracy")}
${posts.length ? `\n## Recent posts\n${posts.map((p) => link(`/blog/${p.slug}`, p.title, p.description)).join("\n")}\n` : ""}
## Optional
${link("/sitemap.xml", "Sitemap index", "every page")}
`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
