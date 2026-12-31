# How Stars Explained calculates

This is the source for the public "How we calculate" page. Change it in the same pull request as any change
to `engine/chart.py` or `engine/birth_time.py`.

| | |
|---|---|
| **Code** | `engine/chart.py`, `engine/birth_time.py`; tests in `engine/tests/` |
| **Ephemeris** | Swiss Ephemeris 2.10.03 (pyswisseph) with the `.se1` data files, 1800 to 2400. No silent fallback: missing files raise an error and `/ready` returns 503 |
| **Evidence** | Independent cross-check against NASA JPL DE421 (section 10), run in CI |
| **Last updated** | 31 Dec 2026 |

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
wrong for smaller places with their own history. US and UK cases are tested from the laws (section 10); a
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
and so on. This is the standard method for Sun-sign columns, since no birth time is known. Each
event is placed by the sign the body is in at that exact moment, not at noon: on a day the Moon changes sign, its
earlier and later aspects fall in different houses.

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

## 8. Tools (`engine/tools.py`)

The single-purpose calculators and the Moon pages. Conventions:

- **Moon calendar** (`GET /api/moon-calendar?year&month&tz`, years 2026 to 2028 only): for each local day, the
  phase name, the share of the disc lit and the Moon's sign at local noon, and the exact time the Moon changes sign.
  The share lit is (1 − cos elongation) / 2 from the Sun–Moon ecliptic elongation; it ignores the Moon's latitude,
  so it can differ from the true illuminated fraction by up to about 1 percentage point. Phase names as in the daily
  sky. Main phases (new, first quarter, full, last quarter) at the exact second.
- **Sun sign** (`POST /api/sun-sign`, birth date in the body): the Sun's sign at the birth time, or at local noon
  when the time is unknown; when the Sun changes sign during that local day, the exact local time it does, and the
  answer is marked uncertain until a time is given.
- **Saturn return** (`POST /api/saturn-return`, birth data in the body): every exact crossing of transiting Saturn
  over the natal Saturn longitude, searched 26 to 33, 55 to 62 and 85 to 92 years after birth (2-day steps,
  bisected to the second; Saturn moves at most about 0.13° a day, so one crossing per step).
- **Chinese zodiac** (`POST /api/chinese-zodiac`, `GET /api/chinese-years` 1900 to 2100): the modern Chinese
  calendar rules, reckoned in China Standard Time (UTC+8): months begin on the Beijing calendar day of a new Moon;
  the month containing the December solstice is month 11; when 13 months fall between two month-11s, the first
  month without a principal term (Sun at a multiple of 30°) is a leap month; New Year is the start of month 1.
  Animal and element from the year's stem and branch ((year − 4) mod 10 and mod 12). A birth date is compared with
  New Year by its local calendar date.
- **Life path number** (web only, in the browser): month, day and year each reduced to one digit, keeping 11, 22
  and 33, then added and reduced again. Numerology has no physical calculation behind it; the site shows the working.

- **Synastry** (`POST /api/synastry`, two sets of birth data in the body, `engine/relations.py`): aspects from each
  of person A's points to each of person B's, using the same points, aspects and orbs as the natal chart (8° when
  either point is the Sun or Moon, 6° otherwise; Ascendant and Midheaven only when that person's time is known; no
  angle-to-angle aspects). House overlays put each of one person's points in the other's houses (house system of
  the other person's chart), only when the other person's birth time is known. No compatibility score.
- **Personal transits** (`POST /api/transits`, birth data, a date and the visitor's time zone in the body): for that
  local day, every exact moment a transiting planet (Sun, Moon, Mercury to Pluto) makes a major aspect to a
  natal point, found by bisecting transit − natal ± aspect angle from hourly steps to the second; "in effect"
  transits are those within 1° at local noon, Moon excluded (it moves too fast), marked applying or separating;
  each planet's natal house and the Moon's house at the start and end of the day. With no birth time, the natal
  Moon is left out (since 24 Dec 2026): it could be up to about 7° from its noon position, so any time given for an
  aspect to it would be made up.
- **My chart** (`POST /api/my-chart`, the same body as personal transits): the natal chart, that day's personal
  transits, and the 30 local days after it. For those days: every exact major aspect from the transiting Sun and
  planets (not the Moon) to a natal point, every move of one of them into another natal house (with a birth time
  only; a retrograde planet moves back into the house before), and each new and full Moon with the natal house it
  falls in. Longitudes are sampled every six hours and each crossing is bisected to the second. A planet that
  crosses a point and turns back over it within six hours, at a station, would be missed; it would pass by less than
  an arcminute.
- **Birthday pages** (web only, from the almanac): the Sun's sign on each calendar date for 2026, 2027 and 2028 in
  US Eastern time, with the exact minute when it changes sign that day. The decan uses the Sun's degree at noon
  Eastern, interpolated between the two exact ingresses (within about 0.1°); a date within 0.5° of a decan line
  lists both decans. Decans by triplicity (the three signs of the element, in zodiac order). Birthstones are the
  modern list by month.

- **Solar return** (`POST /api/solar-return`, birth data, a year 1900 to 2100 and an optional place in the body):
  the exact moment the transiting Sun returns to the natal Sun's longitude, searched within 3 days of the birthday
  (bisected to the second), then a chart cast for that moment with the natal settings. The place defaults to the
  birth place; a different place needs its time zone, latitude and longitude. Rising sign and houses are shown only
  when the birth time is known, because the return moment depends on it.
- **Moon phase at birth** (`POST /api/birth-moon`): the Sun–Moon ecliptic elongation at birth, the phase name and
  share lit by the Moon calendar's rules, waxing or waning, the Moon's sign, and the main phases just before and
  after. With no birth time, noon is used and the answer is marked uncertain when the phase or sign changes that day.
- **Composite chart** (`POST /api/composite`, two sets of birth data, `engine/relations.py`): each point is the
  midpoint of the two people's longitudes, taken on the shorter arc (when both arcs are equal, the one starting
  from the first person's point). Aspects between composite points use the natal orbs; "applying" is left out
  because midpoints do not move. Ascendant, Midheaven and house cusps only when both birth times are known; the
  Moon is marked uncertain when either time is unknown and the Moon changes sign that day.
- **Weekly and monthly sky** (`GET /api/sky/signs/period?start&days&tz`, 7 to 31 days, `engine/sky.py`): the daily
  sign facts merged across the period: each sign's ruler and where it is on the first day, ingresses, exact aspects,
  stations and the main lunar phases, each with its solar house per sign. The Moon's own ingresses and aspects are
  left out of a period (it changes sign every two and a half days); its main phases stay in. The horoscope checker
  (`engine/horoscope_check.py`) checks weekly and monthly texts against the same facts, Moon included.

Evidence (`engine/tests/test_tools.py`, in CI), measured 21 Dec 2026:

| Check | Independent reference | Result |
|---|---|---|
| Every main Moon phase in the 36 monthly calendars (2026 to 2028) | DE421 via Skyfield `moon_phases` | all phases match, worst difference under 10 s |
| Share lit at noon, every day of March 2027 | Skyfield `fraction_illuminated` on DE421 | within 1 percentage point |
| Moon sign at noon and sign-change times, March and July 2027 | DE421 longitude 2 min either side of each change | all pass |
| December 2026 cusp day | DE421 December solstice via Skyfield `seasons` | within 60 s |
| First Saturn return of a 1990 birth | DE421 Saturn longitude at each pass equals natal | within 2″ |
| Chinese New Year, 16 years 1900 to 2034 (including 1985, 2033, 2034) | Hong Kong Observatory and Purple Mountain Observatory published dates | all match |
| Synastry aspect orbs for two test births (`test_relations.py`) | DE421 longitudes via Skyfield | within 5″ |
| Exact transit moments on 21 Dec 2026 (`test_relations.py`) | DE421: transit − natal equals the aspect angle at each moment | Moon within 20″, others within 5″ |
| My chart, 30 days from 25 Dec 2026 (`test_relations.py`) | DE421: same list of aspects found from DE421 alone, each exact at its moment; house changes and lunations also hold | aspects within 5″, lunations within 20″ |
| Solar return moments 2026 to 2028 for a test birth (`test_returns.py`) | DE421 Sun longitude at each moment equals natal | within 2″ |
| Moon phase at birth for a test birth | Skyfield elongation and `fraction_illuminated` on DE421 | elongation within 0.01°, share lit within 1 percentage point |
| Composite points for two test births | midpoints of DE421 longitudes | within 5″ |

## 9. Birth sky (`engine/birth_sky.py`, `POST /api/birth-sky`, page `/birth-sky`)

The 3D view of the sky at a birth. The response is the birth chart plus, for each body, its ecliptic latitude,
distance, altitude and azimuth, and the sidereal time, obliquity and precession that turn the sky for that place.

- **Geocentric, like the chart.** The sky and the wheel show the same positions. Seen from the ground the Moon can
  stand up to 1° lower than shown (parallax); refraction is left out too. Altitudes are shown as whole degrees.
- **Azimuth** runs from north through east.
- **Nodes and Part of Fortune** lie on the ecliptic (latitude 0). They and Lilith have no distance and are drawn as
  points of light, not planets.
- **Unknown birth time:** planets at local noon, and no horizon, ground, houses or angles.
- **Stars and constellation lines:** J2000 catalogue positions moved to the birth date by precession in ecliptic
  longitude (IAU 2006 rate). Proper motion and the slow turn of the ecliptic itself are left out.
- **Drawn, not calculated:** planet sizes (far larger than life, nudged apart where they would overlap), planet
  surfaces, the lake and mountains (made in Blender, scripts in `art/`). Moon and planet phases follow the real
  Sun, Earth and body geometry.

| Check | Reference | Result, 31 Dec 2026 | Tolerance |
|---|---|---|---|
| Altitude and azimuth, ten bodies, 40 random times and places | DE421 through Skyfield | under 0.01° | 0.01° |
| Ecliptic latitude and distance, same set | DE421 | within tolerance | 0.001°, 0.1% |
| Aldebaran, Regulus and Spica in 1905, 1969 and 2048 | Skyfield | within tolerance | 0.1° |
| The 3D scene's own rotation, every body in the sample sky (`web/src/lib/birthSky.test.ts`) | The engine's altitudes and azimuths | within tolerance | 0.01° altitude, 0.02° azimuth |

## 10. Evidence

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
