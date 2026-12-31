import { getPosts } from "./blog";
import { getTexts } from "./evergreen";

// Site navigation: ONE list that drives the desktop dropdowns, the phone menu and the footer.
// Every new public page set (feature) adds its hub here in the same PR, under the section a visitor would look in.
// Hubs whose texts are not approved yet are 404s, so they are left out until they exist: no dead links.
export type NavLink = { href: string; label: string; hint?: string };
export type NavSection = {
  heading: string;
  // Shown in the desktop bar as a dropdown. "About" lives in the phone menu and the footer only.
  inBar: boolean;
  links: NavLink[];
  // Extra links shown only in the dropdown and phone menu (the latest blog posts), never in the footer.
  featured?: { heading: string; links: NavLink[] };
};

export async function getNavSections(): Promise<NavSection[]> {
  const [signs, yearly, compatibility, placements, events, lifePath, posts] = await Promise.all([
    getTexts("signs"),
    getTexts("yearly-2027"),
    getTexts("compatibility"),
    getTexts("placements"),
    getTexts("events"),
    getTexts("life-path"),
    getPosts(),
  ]);
  const has = (t: Record<string, unknown>) => Object.keys(t).length > 0;
  const sections: NavSection[] = [
    {
      heading: "Horoscopes",
      inBar: true,
      links: [
        { href: "/horoscope", label: "Daily horoscopes", hint: "Today and tomorrow for your sign" },
        { href: "/horoscope#weekly", label: "Weekly, monthly and love", hint: "The bigger picture for your sign" },
        ...(has(yearly) ? [{ href: "/signs#2027-yearly-horoscopes", label: "2027 horoscopes", hint: "Your year, month by month" }] : []),
        { href: "/today", label: "Today's sky", hint: "Moon sign, phase and planet times" },
        { href: "/moon", label: "Moon phase today", hint: "% lit, its sign, next full Moon" },
        { href: "/moon/calendar", label: "Moon calendar", hint: "Every phase, month by month" },
        { href: "/transits", label: "Your transits today", hint: "Today's sky against your own chart" },
        { href: "/retrograde", label: "Retrograde now", hint: "Is Mercury retrograde? Every planet, live" },
        ...(has(events) ? [{ href: "/events", label: "Moons and eclipses", hint: "Full Moons, eclipses, 2026 to 2028" }] : []),
      ],
    },
    {
      heading: "Charts & tools",
      inBar: true,
      links: [
        { href: "/my-chart", label: "My chart", hint: "Your saved chart, your day and your month" },
        { href: "/birth-chart", label: "Birth chart", hint: "Your Big Three and full chart, free" },
        { href: "/birth-sky", label: "3D birth sky", hint: "Stand inside the sky you were born under" },
        { href: "/calculators/big-three", label: "Big Three", hint: "Sun, Moon and rising in one go" },
        { href: "/calculators/rising-sign", label: "Rising sign", hint: "Your ascendant, to the arcminute" },
        { href: "/calculators/moon-sign", label: "Moon sign", hint: "Even without a birth time" },
        { href: "/synastry", label: "Synastry chart", hint: "Compare two birth charts, aspect by aspect" },
        { href: "/composite", label: "Composite chart", hint: "One chart for your relationship" },
        ...(has(compatibility) ? [{ href: "/compatibility", label: "Compatibility", hint: "How two signs get along" }] : []),
        { href: "/calculators/saturn-return", label: "Saturn return", hint: "Your exact dates" },
        { href: "/calculators/solar-return", label: "Solar return", hint: "Your birthday chart for the year ahead" },
        { href: "/calculators", label: "All 16 calculators", hint: "Moon phase at birth, life path, Venus and more" },
      ],
    },
    {
      heading: "Learn",
      inBar: true,
      links: [
        ...(has(signs) ? [{ href: "/signs", label: "Zodiac signs", hint: "All 12 signs and 2027 forecasts" }] : []),
        { href: "/zodiac-sign-dates", label: "Zodiac sign dates", hint: "Exact dates, cusp days included" },
        { href: "/birthday", label: "Sign by birthday", hint: "All 366 days, with cusp times" },
        ...(has(placements) ? [{ href: "/placements", label: "Placements", hint: "Your planets, sign by sign" }] : []),
        { href: "/chinese-zodiac", label: "Chinese zodiac", hint: "Your animal, with New Year dates" },
        ...(has(lifePath) ? [{ href: "/life-path-number", label: "Life path numbers", hint: "What 1 to 9, 11, 22 and 33 mean" }] : []),
        { href: "/how-we-calculate", label: "How we calculate", hint: "Our methods, in the open" },
      ],
    },
    ...(posts.length
      ? [{
          heading: "Blog",
          inBar: true,
          links: [{ href: "/blog", label: "All posts", hint: "Astrology, explained like a friend" }],
          featured: { heading: "Latest", links: posts.slice(0, 3).map((p) => ({ href: `/blog/${p.slug}`, label: p.title })) },
        }]
      : []),
    {
      heading: "About",
      inBar: false,
      links: [
        { href: "/about", label: "About us" },
        { href: "/contact", label: "Contact" },
        { href: "/moon/widget", label: "Free Moon widget" },
      ],
    },
  ];
  return sections.filter((s) => s.links.length);
}

// Phones: a swipeable strip under the logo, in this order, so the most used pages show without swiping.
export const STRIP: NavLink[] = [
  { href: "/horoscope", label: "Horoscopes" },
  { href: "/birth-chart", label: "Birth chart" },
  { href: "/blog", label: "Blog" },
  { href: "/birth-sky", label: "3D sky" },
  { href: "/my-chart", label: "My chart" },
  { href: "/moon", label: "Moon" },
  { href: "/calculators", label: "Calculators" },
  { href: "/compatibility", label: "Compatibility" },
  { href: "/today", label: "Today" },
];
