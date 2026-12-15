# How Honest Chart calculates

This is the source for the public "How we calculate" page. Change it in the same pull request as any change
to `engine/chart.py` or `engine/birth_time.py`.

| | |
|---|---|
| **Code** | `engine/chart.py`, `engine/birth_time.py`; tests in `engine/tests/` |
| **Ephemeris** | Swiss Ephemeris 2.10.03 (pyswisseph) with the `.se1` data files, 1800 to 2400. No silent fallback: missing files raise an error and `/ready` returns 503 |
| **Evidence** | Independent cross-check against NASA JPL DE421 (section 6), run in CI |
| **Last updated** | 15 Dec 2026 |

## 1. Settings

| Setting | Default | Options | Notes |
|---|---|---|---|
| Zodiac | Tropical | None yet | Signs start at the March equinox point. Sidereal may come later as an expert option |
| House system | Placidus | Whole Sign, Koch, Equal, Porphyry | Placidus is the long-standing default in Western tools; Whole Sign is one click away |
| Polar fallback | Porphyry | | Placidus and Koch cannot be calculated near the polar circles. The chart then uses Porphyry and says so in `houses.fallback_reason` |
| Lunar node | True Node | Mean Node | The South Node is always exactly opposite the North Node |
| Lilith | Black Moon Lilith, mean apogee | | |
| Chiron | Included | | Needs `seas_18.se1` |
| Part of Fortune | Day/night formula | | Day chart (Sun above the horizon, houses 7 to 12): Ascendant + Moon − Sun. Night chart: Ascendant + Sun − Moon |
| Positions | Apparent geocentric, true ecliptic and equinox of date | | The Swiss Ephemeris default |

## 2. Aspects

Major aspects only, between the ten planets, the North Node, Chiron, the Ascendant and the Midheaven
(not between the Ascendant and the Midheaven themselves).

| Aspect | Angle | Orb when the Sun or Moon is involved | Other orbs |
|---|---|---|---|
| Conjunction | 0° | 8° | 6° |
| Sextile | 60° | 8° | 6° |
| Square | 90° | 8° | 6° |
| Trine | 120° | 8° | 6° |
| Opposition | 180° | 8° | 6° |

An aspect is "applying" when its orb is getting smaller, judged from the two bodies' current speeds.

## 3. Birth time

- A birth time is the clock time at the birth place, in that place's IANA time zone (from the city search).
- The UTC offset is the one in force on that date, from the IANA tz database through Python's `zoneinfo`
  (with the `tzdata` package as a fallback where the system has no zone files).
- A clock time that was skipped when clocks went forward is refused with code `nonexistent_time`.
- A clock time that happened twice when clocks went back is refused with code `ambiguous_time` (HTTP 409) and
  both UTC offsets; the site then asks the visitor to choose `earlier` or `later`.

Known limit: the standard IANA database merges zones that have agreed since 1970, so offsets before 1970 can be
wrong for smaller places with their own history. US and UK cases are tested from the laws (section 6); a
"backzone" build for older births is an open item.

## 4. Unknown birth time

The chart is cast for local noon. The Ascendant, Midheaven, houses and Part of Fortune are left out. The
Moon's position at the start and end of the local day is returned, and if the Moon changes sign that day the
Big Three shows both possible Moon signs instead of guessing.

## 5. Dates supported

1 Jan 1800 to 31 Dec 2399, the range of the bundled data files. Other dates are refused.

## 6. Evidence

### NASA JPL DE421 cross-check (`engine/tests/test_crosscheck_de421.py`, in CI)

150 random moments from 1901 to 2049 and random places between 60° S and 65° N. DE421 is read through
Skyfield, which shares no code with the Swiss Ephemeris.

| Quantity | Worst difference, 15 Dec 2026 | Test tolerance |
|---|---|---|
| Moon | 1.5″ | 3″ |
| Sun, Mercury, Venus, Mars, Jupiter, Saturn | 0.2″ or less | 1″ |
| Uranus, Neptune, Pluto | 0.3″ or less | 1″ |
| Ascendant (from DE421 apparent sidereal time and true obliquity) | 0.002″ | 1″ |
| Midheaven | 0.001″ | 1″ |

One arc-second is 1/3600 of a degree; the display shows whole arc-minutes, so these differences never change
what a visitor sees.

### Daylight saving (`engine/tests/test_birth_time.py`)

Expected offsets come from the laws, not from the tz database: US 1990 (first Sunday in April to last Sunday
in October), US war time in winter 1943 (UTC−4), UK 1990 British Summer Time, UK 1944 double summer time
(UTC+2) and Sydney summer and winter time.

### Astro.com cross-check (`engine/tests/test_astrocom_cusps.py`, in CI)

20 made-up births entered on Astro.com on 15 Dec 2026 (Natal Chart Wheel, Placidus), from Singapore (1° N) to
Murmansk (69° N), six in the southern hemisphere and five before 1970 (Edinburgh 1949, Helsinki 1958, Oslo 1963,
Tokyo 1968, Murmansk 1970). Astro.com's own atlas coordinates are used, so atlas differences do not enter.

| Quantity | Result | Test tolerance |
|---|---|---|
| Local time to UT (time zone and daylight saving history) | all 20 identical to the minute | exact |
| Ascendant and Midheaven (Astro.com prints arc-seconds) | worst 0.5″ | 1″ |
| Cusps 2, 3, 11, 12 (Astro.com prints arc-minutes) | all 80 identical to the arc-minute | same minute |
| Murmansk, where Placidus cannot be drawn | Astro.com also falls back to Porphyry; cusps identical | same as above |

The opposite cusps (4 to 9) are these plus 180°, so all twelve agree.

### Not yet checked

- Chiron and Lilith against an independent source.
