// Fixed lists behind the tool pages (no server-only imports, so client components and sitemaps can use them).
// Every URL pattern is finite (CLAUDE.md, cost guards): see the count in src/lib/pages.ts (TOOL_PAGES).

export const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october",
  "november", "december"];
export const MOON_YEARS = [2026, 2027, 2028];
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const moonMonthSlug = (year: number, month: number) => `${MONTHS[month - 1]}-${year}`;
export const MOON_MONTHS = MOON_YEARS.flatMap((y) => MONTHS.map((_, i) => ({ year: y, month: i + 1, slug: moonMonthSlug(y, i + 1) })));
export const moonMonthFromSlug = (slug: string) => MOON_MONTHS.find((m) => m.slug === slug) ?? null;
export const monthLabel = (year: number, month: number) => `${cap(MONTHS[month - 1])} ${year}`;


export const RETRO_PLANETS = ["Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"] as const;
export type RetroPlanet = (typeof RETRO_PLANETS)[number];
export const retroFromSlug = (slug: string): RetroPlanet | null => RETRO_PLANETS.find((p) => p.toLowerCase() === slug) ?? null;


// ---------- Calculators ----------

// What a calculator page highlights from the chart. "chart" kinds reuse the birth chart engine (date, time, place);
// "date" kinds need only a birth date. Life path is pure arithmetic and runs in the browser.
export type CalculatorKind =
  | { type: "chart"; focus: "Ascendant" | "Midheaven" | "Big Three" | "Saturn return" | string; needsTime: boolean }
  | { type: "date"; tool: "sun-sign" | "chinese-zodiac" | "life-path" }
  | { type: "custom"; tool: "solar-return" | "birth-moon" };

export type Calculator = {
  slug: string;
  name: string; // the tool's name, used in the menu and hub
  title: string; // page title (keep it under 60 characters)
  description: string;
  lead: string;
  button: string;
  kind: CalculatorKind;
};

export const CALCULATORS: Calculator[] = [
  { slug: "rising-sign", name: "Rising sign calculator", title: "Rising sign calculator: find your ascendant",
    description: "Find your rising sign (ascendant) from your birth date, time and place, calculated to the arcminute with the Swiss Ephemeris. Free, nothing stored.",
    lead: "Your rising sign is the zodiac sign that was coming up over the eastern horizon at the moment you were born. It changes about every two hours, so it needs your birth time and place.",
    button: "Find my rising sign",
    kind: { type: "chart", focus: "Ascendant", needsTime: true } },
  { slug: "moon-sign", name: "Moon sign calculator", title: "Moon sign calculator: what is my Moon sign?",
    description: "Find your Moon sign from your birth date, time and place. Don't know your birth time? We show both possible signs if the Moon changed sign that day.",
    lead: "The Moon changes sign every two to three days, so your date usually settles it. If the Moon changed sign on your birthday, your birth time tells which side you were born on.",
    button: "Find my Moon sign",
    kind: { type: "chart", focus: "Moon", needsTime: false } },
  { slug: "big-three", name: "Big Three calculator", title: "Big Three calculator: Sun, Moon and rising",
    description: "Find your Sun, Moon and rising sign in one go, with a shareable card. Calculated with the Swiss Ephemeris, nothing stored.",
    lead: "Your Sun, Moon and rising sign are the three placements people mean by your “Big Three”.",
    button: "Find my Big Three",
    kind: { type: "chart", focus: "Big Three", needsTime: true } },
  { slug: "sun-sign", name: "Zodiac sign calculator", title: "Zodiac sign calculator: what is my sign?",
    description: "What zodiac sign am I? Enter your birthday to find your Sun sign. Born on a cusp day, we give the exact time the Sun changed sign that year.",
    lead: "Your zodiac sign is the sign the Sun was in when you were born. The changeover dates shift by a day from year to year, so on a cusp day we work out the exact time for your year.",
    button: "Find my sign",
    kind: { type: "date", tool: "sun-sign" } },
  { slug: "venus-sign", name: "Venus sign calculator", title: "Venus sign calculator: find your Venus sign",
    description: "Find your Venus sign, the placement astrologers read for love, taste and what you value. Free, calculated from your birth date and place.",
    lead: "Venus spends about four weeks in each sign, so your birth date nearly always settles it.",
    button: "Find my Venus sign",
    kind: { type: "chart", focus: "Venus", needsTime: false } },
  { slug: "mars-sign", name: "Mars sign calculator", title: "Mars sign calculator: find your Mars sign",
    description: "Find your Mars sign, the placement for drive, anger and desire. Free, calculated from your birth date and place with the Swiss Ephemeris.",
    lead: "Mars spends about six weeks in a sign, sometimes months when it turns retrograde.",
    button: "Find my Mars sign",
    kind: { type: "chart", focus: "Mars", needsTime: false } },
  { slug: "mercury-sign", name: "Mercury sign calculator", title: "Mercury sign calculator: find your Mercury sign",
    description: "Find your Mercury sign, the placement for how you think and talk. Free, calculated from your birth date and place.",
    lead: "Mercury stays close to the Sun, so it is always in your Sun sign or one of the two signs next to it.",
    button: "Find my Mercury sign",
    kind: { type: "chart", focus: "Mercury", needsTime: false } },
  { slug: "north-node", name: "North Node calculator", title: "North Node calculator: find your North Node sign",
    description: "Find your North and South Node signs and houses (True Node by default, Mean Node as an option). Free, nothing stored.",
    lead: "The lunar nodes are where the Moon's path crosses the Sun's. They stay in a sign for about 18 months.",
    button: "Find my North Node",
    kind: { type: "chart", focus: "North Node", needsTime: false } },
  { slug: "chiron", name: "Chiron calculator", title: "Chiron calculator: find your Chiron sign",
    description: "Find your Chiron sign and house from your birth details. Free, calculated with the Swiss Ephemeris.",
    lead: "Chiron is a small body between Saturn and Uranus. It spends from about 2 to 8 years in a sign.",
    button: "Find my Chiron sign",
    kind: { type: "chart", focus: "Chiron", needsTime: false } },
  { slug: "lilith", name: "Black Moon Lilith calculator", title: "Black Moon Lilith calculator: your Lilith sign",
    description: "Find your Black Moon Lilith sign and house (mean Lilith, the usual convention). Free, nothing stored.",
    lead: "Black Moon Lilith is the far point of the Moon's orbit around Earth. It spends about nine months in a sign.",
    button: "Find my Lilith sign",
    kind: { type: "chart", focus: "Lilith", needsTime: false } },
  { slug: "midheaven", name: "Midheaven calculator", title: "Midheaven calculator: find your MC sign",
    description: "Find your Midheaven (MC), the top of your chart, from your birth date, time and place. Free, calculated to the arcminute.",
    lead: "The Midheaven is the point of the zodiac that was highest in the sky when you were born. Like the rising sign, it needs your birth time.",
    button: "Find my Midheaven",
    kind: { type: "chart", focus: "Midheaven", needsTime: true } },
  { slug: "saturn-return", name: "Saturn return calculator", title: "Saturn return calculator: exact dates",
    description: "When is your Saturn return? The exact dates Saturn comes back to where it was when you were born, for your first, second and third returns.",
    lead: "Saturn takes about 29.5 years to go round the zodiac. Your Saturn return is when it comes back to the exact degree it held when you were born, often three times over about a year as it turns retrograde.",
    button: "Find my Saturn return",
    kind: { type: "chart", focus: "Saturn return", needsTime: false } },
  { slug: "life-path-number", name: "Life path number calculator", title: "Life path number calculator, with the working",
    description: "Find your life path number from your birth date, with every step of the adding shown. Master numbers 11, 22 and 33 are kept.",
    lead: "In numerology, your life path number comes from adding up the digits of your birth date. We show every step, so you can check it.",
    button: "Find my number",
    kind: { type: "date", tool: "life-path" } },
  { slug: "chinese-zodiac", name: "Chinese zodiac calculator", title: "Chinese zodiac calculator: your animal and element",
    description: "Find your Chinese zodiac animal, element and yin or yang from your birthday, using the real Chinese New Year date of your birth year.",
    lead: "The Chinese year starts at Chinese New Year, between 21 January and 20 February, not on 1 January. If you were born in January or February, the New Year date decides your animal.",
    button: "Find my animal",
    kind: { type: "date", tool: "chinese-zodiac" } },
  { slug: "solar-return", name: "Solar return calculator", title: "Solar return calculator: your birthday chart",
    description: "Free solar return chart: the exact moment the Sun returns to its birth degree this year, with the return chart's rising sign, Moon and houses.",
    lead: "Your solar return is the moment the Sun comes back to the exact degree it held when you were born, on or within a day of your birthday. Astrologers read the chart for that moment as a theme for the year ahead.",
    button: "Find my solar return",
    kind: { type: "custom", tool: "solar-return" } },
  { slug: "birth-moon-phase", name: "Birth Moon phase calculator", title: "What Moon phase was I born under? Free calculator",
    description: "Find the Moon phase on the day you were born: new, crescent, quarter, gibbous or full, how much was lit, and the new and full Moons around your birth.",
    lead: "The Moon's phase is the angle between the Sun and the Moon. Enter your birth details to see which phase you were born under, how much of the Moon was lit, and its sign.",
    button: "Find my Moon phase",
    kind: { type: "custom", tool: "birth-moon" } },
];
export const calculatorFromSlug = (slug: string) => CALCULATORS.find((c) => c.slug === slug) ?? null;

