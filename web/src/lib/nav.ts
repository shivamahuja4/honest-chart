import { getPosts } from "./blog";
import { getTexts } from "./evergreen";

// Site navigation, shared by the header menu and the footer. Hubs whose texts are not approved yet are 404s,
// so they are left out until they exist: no dead links in the menu.
export type NavLink = { href: string; label: string; hint?: string };
export type NavSection = { heading: string; links: NavLink[] };

export async function getNavSections(): Promise<NavSection[]> {
  const [signs, compatibility, placements, events, posts] = await Promise.all([
    getTexts("signs"),
    getTexts("compatibility"),
    getTexts("placements"),
    getTexts("events"),
    getPosts(),
  ]);
  const has = (t: Record<string, unknown>) => Object.keys(t).length > 0;
  const sections: NavSection[] = [
    {
      heading: "Daily",
      links: [
        { href: "/horoscope", label: "Daily horoscopes", hint: "Today and tomorrow for your sign" },
        { href: "/today", label: "Today's sky", hint: "Moon sign, phase and planet times" },
        { href: "/moon", label: "Moon phase today", hint: "% lit, Moon calendar, next full Moon" },
        { href: "/retrograde", label: "Retrograde now", hint: "Is Mercury retrograde? Every planet, live" },
      ],
    },
    {
      heading: "Tools",
      links: [
        { href: "/birth-chart", label: "Birth chart", hint: "Your Big Three and full chart, free" },
        { href: "/calculators/rising-sign", label: "Rising sign", hint: "Your ascendant, to the arcminute" },
        { href: "/calculators/moon-sign", label: "Moon sign", hint: "Even without a birth time" },
        { href: "/calculators", label: "All calculators", hint: "Venus, Saturn return, life path and more" },
        ...(has(compatibility) ? [{ href: "/compatibility", label: "Compatibility", hint: "How two signs get along" }] : []),
      ],
    },
    {
      heading: "Learn",
      links: [
        ...(posts.length ? [{ href: "/blog", label: "Blog", hint: "Astrology, explained like a friend" }] : []),
        ...(has(signs) ? [{ href: "/signs", label: "Zodiac signs", hint: "All 12 signs and 2027 forecasts" }] : []),
        { href: "/zodiac-sign-dates", label: "Zodiac sign dates", hint: "Exact dates, cusp days included" },
        { href: "/chinese-zodiac", label: "Chinese zodiac", hint: "Your animal, with New Year dates" },
        ...(has(placements) ? [{ href: "/placements", label: "Placements", hint: "Your planets, sign by sign" }] : []),
        ...(has(events) ? [{ href: "/events", label: "Moons and eclipses", hint: "Full Moons, eclipses, retrogrades" }] : []),
      ],
    },
    {
      heading: "About",
      links: [
        { href: "/how-we-calculate", label: "How we calculate" },
        { href: "/about", label: "About us" },
        { href: "/contact", label: "Contact" },
      ],
    },
  ];
  return sections.filter((s) => s.links.length);
}

// The few links shown in the header bar itself; everything else is in the menu.
export const PRIMARY_NAV: NavLink[] = [
  { href: "/horoscope", label: "Horoscopes" },
  { href: "/today", label: "Today" },
  { href: "/birth-chart", label: "Birth chart" },
  { href: "/compatibility", label: "Compatibility" },
  { href: "/blog", label: "Blog" },
];

// Phones show the same links in a swipeable strip, ordered so Horoscopes, Birth chart and Blog fit on screen.
export const STRIP_ORDER = ["/horoscope", "/birth-chart", "/blog", "/today", "/compatibility"];
