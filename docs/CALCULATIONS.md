# How Stars Explained calculates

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

## 6. Daily sky (`engine/sky.py`, `GET /api/sky`, `GET /api/sky/signs`)

The facts every horoscope and the "Today's sky" page are written from. One local calendar day, midnight to
midnight in the given time zone (23 or 25 hours on clock-change days). The site uses US Eastern time.

| Fact | How it is found |
|---|---|
| Sign changes (ingresses) | Sun, Moon and planets Mercury to Pluto; the moment the tropical longitude crosses a multiple of 30°, forwards or backwards (retrograde) |
| Exact aspects | Every pair of those ten bodies; conjunction, sextile, square, trine and opposition; the moment the angle between them is exact |
| Stations | Mercury to Pluto; the moment the longitude speed changes sign (turns retrograde or direct) |
| Lunar phases | New, first quarter, full and last quarter; the Moon-Sun angle is 0°, 90°, 180° or 270° |
| Moon phase name at noon | Main phase names only within 6° of exact (about half a day); otherwise waxing or waning crescent or gibbous |
| Noon positions | All ten bodies at local noon |

Search: the day is sampled every hour, then each crossing is narrowed by bisection to one second. The Moon moves
about 0.55° an hour, so no two crossings of one kind fit inside an hour.

**Solar houses for Sun-sign horoscopes.** For each Sun sign, that sign is the 1st house, the next sign the 2nd,
and so on. This is the standard method for Sun-sign columns, since no birth time is known.

**Rulers (horoscopes only).** Modern rulers, as popular Sun-sign horoscopes use them: Aries Mars, Taurus Venus,
Gemini Mercury, Cancer Moon, Leo Sun, Virgo Mercury, Libra Venus, Scorpio Pluto, Sagittarius Jupiter, Capricorn
Saturn, Aquarius Uranus, Pisces Neptune. The birth chart page shows traditional rulers with the modern ones in
brackets.

Evidence (`engine/tests/test_sky.py`, against NASA JPL DE421 through Skyfield), observed 15 Dec 2026:
- All 50 main lunar phases of 2026 found, none missed or doubled at day edges; worst timing difference 1.0 s.
- Every exact aspect over 30 days is exact in DE421 to 0.73″ or better.
- Every ingress over 120 days crosses the sign boundary in DE421 within two minutes either side.
- Mercury's six 2026 stations: retrograde 26 Feb, 29 Jun, 24 Oct; direct 20 Mar, 23 Jul, 13 Nov (UTC dates).

Horoscope fact check (`engine/horoscope_check.py`): a drafted reading may only name aspects, ingresses,
stations, lunar phases, houses and clock times that appear in that sign's facts for that day. Phases after
"next", "last", "coming" or "upcoming" are allowed, since they point outside the day. Tests:
`engine/tests/test_horoscope_check.py`.

## 7. Almanac (`engine/almanac.py`, `GET /api/almanac`)

The facts behind the evergreen pages (sign dates, planet-in-sign periods, Mercury retrograde, full Moons,
eclipses). The window is fixed, 1 Jan 2026 to 1 Jan 2029 UTC, so every page set built from it is finite.

- **Sign periods:** every tropical sign entry of the Sun, Moon and Mercury to Pluto, found by sampling
  (Moon every 6 h, Mercury every 12 h, Sun, Venus and Mars daily, slower planets every 2 days) and bisecting
  to the second. Retrograde re-entries into the previous sign are kept and flagged (`retrograde_entry`).
  The first period's start and the last period's end fall outside the window and are left empty.
- **Retrogrades:** station retrograde to station direct for Mercury to Pluto, with sign and degree at each
  station. A station is where geocentric longitude speed changes sign.
- **New and full Moons:** Sun–Moon elongation of 0° and 180°, to the second, with the Moon's sign and degree.
- **Eclipses:** Swiss Ephemeris global solar eclipse search and lunar eclipse search; type is total,
  annular, hybrid, partial or penumbral.
- The whole almanac is computed once per process (about 0.6 s, about 100 KB of JSON) and served with the
  immutable cache headers of the daily sky.

Evidence (`engine/tests/test_almanac.py`, in CI), measured 15 Dec 2026:

| Check | Independent reference | Worst difference | Test tolerance |
|---|---|---|---|
| New and full Moons (75) | DE421 via Skyfield `moon_phases` | 1.07 s | 10 s |
| Sun into Aries, Cancer, Libra, Capricorn | DE421 via Skyfield `seasons` | 0.96 s | 60 s |
| Lunar eclipses (8): time of greatest eclipse and type | Skyfield `eclipselib` on DE421 | 4.2 s, all types match | 120 s |
| Solar eclipses (6): date and type | NASA Five Millennium Canon dates; DE421 new Moon within 3 h, Moon's latitude under 1.6° | all match | exact date and type |
| Sign entries | DE421 longitude is on opposite sides of the boundary 2 min (Moon) or 20 min (others) either side | all pass | as stated |
| Stations | DE421 longitude moves the expected way 2 days (Mercury, Venus, Mars) or 6 days (others) either side of each station | all pass | as stated |

## 8. Evidence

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
