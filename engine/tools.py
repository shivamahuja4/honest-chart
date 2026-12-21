"""Small calculators behind the site's single-purpose tools.

- `moon_calendar`: the Moon's phase, light and sign for every day of one month, plus the exact time of each
  main phase. Public facts, the same for everyone.
- `sun_sign`: the Sun sign for a birth date, and, when the Sun changes sign that local day, the exact local
  time it does, so people born on a cusp day get a real answer instead of a fixed date range.
- `saturn_returns`: every exact pass of transiting Saturn over its natal position, for the first and second
  returns.

Conventions and evidence: docs/CALCULATIONS.md ("Tools").
"""
import math
from datetime import date, datetime, time, timedelta, timezone

import swisseph as swe

import birth_time as bt
import chart as C
from sky import _bisect, _jd_to_utc, _lon, _roots, _stamp, _wrap, day_window, lunar_phases, moon_phase_name


def _sign(lon: float) -> str:
    return C.SIGNS[int((lon % 360) // 30)]


def _local_noon_jd(day: date, tz_name: str) -> float:
    noon = datetime.combine(day, time(12)).replace(tzinfo=bt._zone(tz_name)).astimezone(timezone.utc)
    return C.julian_day(noon)


def moon_calendar(year: int, month: int, tz_name: str) -> dict:
    """Every day of one month: phase name, % lit and the Moon's sign at local noon, and the time the Moon
    changes sign that day if it does. Plus each new Moon, first quarter, full Moon and last quarter."""
    C._ensure_ephe()
    first = date(year, month, 1)
    nxt = date(year + (month == 12), month % 12 + 1, 1)
    days = []
    d = first
    while d < nxt:
        start, end = day_window(d, tz_name)
        jd0, jd1 = C.julian_day(start), C.julian_day(end)
        noon = _local_noon_jd(d, tz_name)
        elong = (_lon(noon, swe.MOON) - _lon(noon, swe.SUN)) % 360
        ingress = None
        for k in range(12):
            for jd in _roots(lambda t, b=k * 30.0: _wrap(_lon(t, swe.MOON) - b), jd0, jd1):
                ingress = {"sign": _sign(_lon(jd + 1 / 1440, swe.MOON)), **_stamp(jd, tz_name)}
        days.append({
            "date": d.isoformat(),
            "phase": moon_phase_name(elong),
            "elongation": round(elong, 2),
            "illumination_pct": round((1 - math.cos(math.radians(elong))) / 2 * 100, 1),
            "waxing": elong < 180,
            "sign_at_noon": _sign(_lon(noon, swe.MOON)),
            "ingress": ingress,
        })
        d += timedelta(days=1)
    start, _ = day_window(first, tz_name)
    end, _ = day_window(nxt, tz_name)
    phases = sorted(lunar_phases(C.julian_day(start), C.julian_day(end), tz_name), key=lambda p: p["utc"])
    return {"year": year, "month": month, "timezone": tz_name, "days": days, "phases": phases}


def sun_sign(day: date, clock: time | None, tz_name: str, ambiguous: str | None = None) -> dict:
    """Sun sign for a local date (and time, if known). On a day the Sun changes sign, says when."""
    C._ensure_ephe()
    start, end = day_window(day, tz_name)
    jd0, jd1 = C.julian_day(start), C.julian_day(end)
    change = None
    for k in range(12):
        for jd in _roots(lambda t, b=k * 30.0: _wrap(_lon(t, swe.SUN) - b), jd0, jd1):
            change = {"from": _sign(_lon(jd - 1 / 1440, swe.SUN)), "to": _sign(_lon(jd + 1 / 1440, swe.SUN)),
                      **_stamp(jd, tz_name)}
    jd = C.julian_day(bt.resolve(day, clock, tz_name, ambiguous).utc)  # unknown time: local noon
    lon = _lon(jd, swe.SUN) % 360
    return {
        "date": day.isoformat(),
        "time_known": clock is not None,
        "sign": _sign(lon),
        "degree": round(lon % 30, 4),
        # Without a time, a cusp day has two possible signs; the time of the change tells which.
        "sign_change": change,
        "certain": clock is not None or change is None,
    }


SATURN_PERIOD_YEARS = 29.4571
RETURN_WINDOWS = ((1, 26, 33), (2, 55, 62), (3, 85, 92))  # return number, search window in years after birth


def saturn_returns(chart: dict) -> dict:
    """Exact passes of transiting Saturn over natal Saturn. Saturn often crosses the point three times (direct,
    retrograde, direct) within about a year; each crossing is listed."""
    C._ensure_ephe()
    natal = next(b for b in chart["bodies"] if b["name"] == "Saturn")
    target = natal["longitude"]
    birth_jd = chart["moment"]["julian_day_ut"]
    last_jd = swe.julday(2399, 12, 31, 0)
    out = []
    for n, y0, y1 in RETURN_WINDOWS:
        a, b = birth_jd + y0 * 365.25, min(birth_jd + y1 * 365.25, last_jd)
        if a >= b:
            break
        f = lambda t: _wrap(_lon(t, swe.SATURN) - target)  # noqa: E731
        passes = []
        step = 2.0  # Saturn moves at most about 0.13° a day and turns months apart, so one crossing per step
        t0, f0 = a, f(a)
        while t0 < b:
            t1 = min(t0 + step, b)
            f1 = f(t1)
            if (f0 < 0) != (f1 < 0) and abs(f0) < 90 and abs(f1) < 90:
                jd = _bisect(f, t0, t1, f0)
                utc = _jd_to_utc(jd)
                passes.append({"utc": utc.isoformat(), "retrograde": C._calc(jd, swe.SATURN)[3] < 0,
                               "age_years": round((jd - birth_jd) / 365.25, 2)})
            t0, f0 = t1, f1
        out.append({"number": n, "passes": passes})
    return {"natal_saturn": {"sign": natal["sign"], "degree": natal["degree"], "display": natal["display"]},
            "returns": out}


# ---------- Chinese zodiac ----------

ANIMALS = ["Rat", "Ox", "Tiger", "Rabbit", "Dragon", "Snake", "Horse", "Goat", "Monkey", "Rooster", "Dog", "Pig"]
ELEMENTS = ["Wood", "Fire", "Earth", "Metal", "Water"]
BEIJING = "Asia/Shanghai"  # the Chinese calendar is reckoned in China Standard Time (UTC+8)


def _beijing_date(jd: float) -> date:
    return _jd_to_utc(jd).astimezone(bt._zone(BEIJING)).date()


def _crossings(f, jd0: float, jd1: float, step: float) -> list[float]:
    """Times in [jd0, jd1) where the angle-valued f crosses zero upward, sampled every `step` days."""
    out, a, fa = [], jd0, f(jd0)
    while a < jd1:
        b = min(a + step, jd1)
        fb = f(b)
        if fa < 0 <= fb and fb - fa < 90:
            out.append(_bisect(f, a, b, fa))
        a, fa = b, fb
    return out


def _month_starts(jd0: float, jd1: float) -> list[date]:
    elong = lambda t: _wrap(_lon(t, swe.MOON) - _lon(t, swe.SUN))  # noqa: E731
    return [_beijing_date(jd) for jd in _crossings(elong, jd0, jd1, 1.0)]


def _sun_at(degree: float, jd0: float, jd1: float) -> list[float]:
    return _crossings(lambda t: _wrap(_lon(t, swe.SUN) - degree), jd0, jd1, 2.0)


def _solstice_month_start(year: int) -> date:
    """Start of lunar month 11, the month that contains the December solstice of `year`."""
    jd = swe.julday(year, 12, 1, 0)
    solstice = _beijing_date(_sun_at(270.0, jd, jd + 40)[0])
    return max(d for d in _month_starts(jd - 35, jd + 40) if d <= solstice)


def chinese_new_year(year: int) -> date:
    """First day of the Chinese year that starts in Gregorian `year`.

    The modern rules (in force since 1645, as published by the Purple Mountain Observatory): months begin on
    the Beijing calendar day of a new Moon; the month containing the December solstice is month 11; when 13
    months fall between two such months, the first one that contains no principal term (the Sun at a multiple
    of 30°) is a leap month and keeps the previous number. New Year is the start of month 1, two numbered
    months after month 11.
    """
    C._ensure_ephe()
    m11, m11_next = _solstice_month_start(year - 1), _solstice_month_start(year)
    jd = swe.julday(year - 1, 11, 15, 0)
    starts = [d for d in _month_starts(jd, jd + 420) if m11 <= d <= m11_next]
    leap = None
    if len(starts) == 14:  # 13 months between the two month-11 starts
        terms = [_beijing_date(t) for k in range(12) for t in _sun_at(k * 30.0, jd, jd + 420)]
        for a, b in zip(starts[1:], starts[2:]):
            if not any(a <= t < b for t in terms):
                leap = a
                break
    numbered = [d for d in starts[1:] if d != leap]
    return numbered[1]


def chinese_sign(day: date) -> dict:
    """Animal, element and yin or yang of the Chinese year a birth date falls in (by the local birth date)."""
    ny = chinese_new_year(day.year)
    year = day.year if day >= ny else day.year - 1
    stem, branch = (year - 4) % 10, (year - 4) % 12
    return {
        "date": day.isoformat(),
        "chinese_year_starts": (ny if year == day.year else chinese_new_year(year)).isoformat(),
        "next_new_year": (chinese_new_year(year + 1)).isoformat(),
        "gregorian_year": year,
        "animal": ANIMALS[branch],
        "element": ELEMENTS[stem // 2],
        "yin_yang": "yang" if stem % 2 == 0 else "yin",
        "before_new_year": day < ny,
    }


def chinese_years(first: int = 1900, last: int = 2100) -> list[dict]:
    """New Year date, animal and element of every Chinese year starting from `first` to `last` (a fixed table)."""
    out = []
    for y in range(first, last + 1):
        stem, branch = (y - 4) % 10, (y - 4) % 12
        out.append({"year": y, "starts": chinese_new_year(y).isoformat(), "animal": ANIMALS[branch],
                    "element": ELEMENTS[stem // 2], "yin_yang": "yang" if stem % 2 == 0 else "yin"})
    for a, b in zip(out, out[1:]):
        a["ends"] = (date.fromisoformat(b["starts"]) - timedelta(days=1)).isoformat()
    out[-1]["ends"] = (chinese_new_year(last + 1) - timedelta(days=1)).isoformat()
    return out


# ---------- Solar return ----------

def solar_return_moment(natal_sun: float, year: int, birth_month: int, birth_day: int) -> float:
    """Julian day (UT) when the Sun comes back to its exact natal longitude in `year`.

    The Sun moves about 1° a day and never stations, so there is exactly one crossing within a few days of the
    birthday; it is bracketed from 3 days before to 3 days after and bisected to well under a second."""
    day = min(birth_day, 28) if birth_month == 2 else birth_day
    mid = C.julian_day(datetime(year, birth_month, day, 12, tzinfo=timezone.utc))
    f = lambda t: _wrap(_lon(t, swe.SUN) - natal_sun)  # noqa: E731
    roots = _roots(f, mid - 3, mid + 3)
    if len(roots) != 1:
        raise ValueError(f"expected one solar return near the birthday in {year}, found {len(roots)}")
    return roots[0]


def solar_return(natal: dict, year: int, tz_name: str, lat: float, lon: float, settings: "C.ChartSettings") -> dict:
    """A chart for the moment of the solar return, cast for where the person spends that birthday."""
    sun = next(b for b in natal["bodies"] if b["name"] == "Sun")["longitude"]
    bdate = date.fromisoformat(natal["input"]["date"])
    jd = solar_return_moment(sun, year, bdate.month, bdate.day)
    utc = _jd_to_utc(jd)
    local = utc.astimezone(bt._zone(tz_name))
    # Cast through the natal chart code so houses, points and aspects follow the same conventions. fold picks the
    # right hour if the moment falls in a repeated clock-change hour.
    chart = C.natal_chart(local.date(), local.time().replace(tzinfo=None), tz_name, lat, lon, settings,
                          "later" if local.fold else "earlier")
    return {"year": year, "moment": _stamp(jd, tz_name), "natal_sun_longitude": round(sun, 6), "chart": chart}


# ---------- The Moon phase you were born under ----------

def birth_moon(natal: dict) -> dict:
    """The Moon's phase at birth (at local noon when the time is unknown), with the new and full Moons either side."""
    jd = natal["moment"]["julian_day_ut"]
    by = {b["name"]: b for b in natal["bodies"]}
    elong = (by["Moon"]["longitude"] - by["Sun"]["longitude"]) % 360
    tz = natal["input"]["timezone"]
    elong_f = lambda t: _wrap(_lon(t, swe.MOON) - _lon(t, swe.SUN))  # noqa: E731

    def nearest(angle: float, before: bool) -> dict:
        lo, hi = (jd - 31, jd) if before else (jd, jd + 31)
        roots = _roots(lambda t: _wrap(elong_f(t) - angle), lo, hi)
        t = roots[-1] if before else roots[0]
        return {"sign": C.sign_of(_lon(t, swe.MOON))["sign"], **_stamp(t, tz)}

    # Phase name within half a day of a main phase is only certain when the birth time is known.
    uncertain = not natal["time_known"] and any(abs(((elong - a + 180) % 360) - 180) < 7 for a in (0, 90, 180, 270))
    return {
        "elongation": round(elong, 4),
        "phase": moon_phase_name(elong),
        "illumination_pct": round((1 - math.cos(math.radians(elong))) / 2 * 100, 1),
        "waxing": elong < 180,
        "moon_sign": by["Moon"]["sign"],
        "time_known": natal["time_known"],
        "phase_uncertain": uncertain,
        "previous_new_moon": nearest(0.0, True),
        "previous_full_moon": nearest(180.0, True),
        "next_new_moon": nearest(0.0, False),
        "next_full_moon": nearest(180.0, False),
    }
