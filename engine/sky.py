"""The day's real sky: the facts every horoscope is written from.

For one local calendar day this finds, to the second, every sign change (ingress), exact major aspect between
the Sun, Moon and planets, retrograde or direct station, and main lunar phase, plus noon positions. Per-sign
facts use solar houses (the reader's Sun sign as the 1st house), the usual method for Sun-sign horoscopes.
Conventions and evidence: docs/CALCULATIONS.md ("Daily sky").
"""
import math
from datetime import date, datetime, time, timedelta, timezone

from functools import lru_cache

import swisseph as swe

import birth_time as bt
import chart as C

BODIES = [(n, i) for n, i in C.PLANETS]  # Sun, Moon, Mercury ... Pluto
STATION_BODIES = [(n, i) for n, i in BODIES if n not in ("Sun", "Moon")]
PHASES = [("new moon", 0.0), ("first quarter", 90.0), ("full moon", 180.0), ("last quarter", -90.0)]

# Modern rulers, the convention of popular Sun-sign horoscopes (Scorpio Pluto, Aquarius Uranus, Pisces Neptune).
RULERS = {
    "Aries": "Mars", "Taurus": "Venus", "Gemini": "Mercury", "Cancer": "Moon", "Leo": "Sun", "Virgo": "Mercury",
    "Libra": "Venus", "Scorpio": "Pluto", "Sagittarius": "Jupiter", "Capricorn": "Saturn",
    "Aquarius": "Uranus", "Pisces": "Neptune",
}

STEP_HOURS = 1.0  # the Moon moves about 0.55° an hour, so no two crossings of one kind fit inside a step
PRECISION_DAYS = 1 / 86400  # bisect to one second


def _wrap(x: float) -> float:
    return (x + 180.0) % 360.0 - 180.0


@lru_cache(maxsize=4096)
def _lon(jd: float, body: int) -> float:
    return C._calc(jd, body)[0]


def _speed(jd: float, body: int) -> float:
    return C._calc(jd, body)[3]


def _bisect(f, a: float, b: float, fa: float) -> float:
    while b - a > PRECISION_DAYS:
        m = (a + b) / 2
        fm = f(m)
        if (fm < 0) == (fa < 0):
            a, fa = m, fm
        else:
            b = m
    return (a + b) / 2


def _roots(f, jd0: float, jd1: float) -> list[float]:
    """Times in [jd0, jd1) where the angle-valued f crosses zero (ignoring the jump at ±180)."""
    out = []
    n = max(1, int(round((jd1 - jd0) * 24 / STEP_HOURS)))
    step = (jd1 - jd0) / n
    a, fa = jd0, f(jd0)
    for k in range(1, n + 1):
        b = jd0 + k * step
        fb = f(b)
        if (fa < 0) != (fb < 0) and abs(fa) < 90 and abs(fb) < 90:
            out.append(_bisect(f, a, b, fa))
        a, fa = b, fb
    return out


def day_window(day: date, tz_name: str) -> tuple[datetime, datetime]:
    """UTC start and end of a local calendar day (23 or 25 hours on clock-change days)."""
    tz = bt._zone(tz_name)
    start = datetime.combine(day, time(0)).replace(tzinfo=tz).astimezone(timezone.utc)
    end = datetime.combine(day + timedelta(days=1), time(0)).replace(tzinfo=tz).astimezone(timezone.utc)
    return start, end


UNIX_EPOCH_JD = 2440587.5


def _jd_to_utc(jd: float) -> datetime:
    return datetime(1970, 1, 1, tzinfo=timezone.utc) + timedelta(seconds=round((jd - UNIX_EPOCH_JD) * 86400))


def _stamp(jd: float, tz_name: str) -> dict:
    utc = _jd_to_utc(jd)
    local = utc.astimezone(bt._zone(tz_name))
    return {"utc": utc.isoformat(), "local": local.isoformat(), "local_time": local.strftime("%H:%M")}


def ingresses(jd0: float, jd1: float, tz_name: str) -> list[dict]:
    out = []
    for name, body in BODIES:
        for k in range(12):
            boundary = k * 30.0
            for jd in _roots(lambda t, b=boundary: _wrap(_lon(t, body) - b), jd0, jd1):
                lon_after = _lon(jd + 1 / 1440, body)
                retro = _speed(jd, body) < 0
                sign = C.SIGNS[int((lon_after % 360) // 30)]
                out.append({"body": name, "sign": sign, "retrograde": retro, **_stamp(jd, tz_name)})
    return sorted(out, key=lambda e: e["utc"])


def exact_aspects(jd0: float, jd1: float, tz_name: str) -> list[dict]:
    out = []
    for i, (na, ia) in enumerate(BODIES):
        for nb, ib in BODIES[i + 1:]:
            def sep(t, ia=ia, ib=ib):
                return _wrap(_lon(t, ia) - _lon(t, ib))
            for aspect, angle in C.ASPECTS:
                targets = [angle] if angle in (0, 180) else [angle, -angle]
                for target in targets:
                    for jd in _roots(lambda t, x=target: _wrap(sep(t) - x), jd0, jd1):
                        out.append({"a": na, "b": nb, "aspect": aspect, "sign_a": C.sign_of(_lon(jd, ia))["sign"],
                                    "sign_b": C.sign_of(_lon(jd, ib))["sign"], **_stamp(jd, tz_name)})
    return sorted(out, key=lambda e: e["utc"])


def stations(jd0: float, jd1: float, tz_name: str) -> list[dict]:
    out = []
    for name, body in STATION_BODIES:
        s0, s1 = _speed(jd0, body), _speed(jd1, body)
        if (s0 < 0) != (s1 < 0):
            jd = _bisect(lambda t: _speed(t, body), jd0, jd1, s0)
            out.append({"body": name, "direction": "retrograde" if s0 > 0 else "direct",
                        "sign": C.sign_of(_lon(jd, body))["sign"], **_stamp(jd, tz_name)})
    return out


def lunar_phases(jd0: float, jd1: float, tz_name: str) -> list[dict]:
    out = []
    elong = lambda t: _wrap(_lon(t, swe.MOON) - _lon(t, swe.SUN))  # noqa: E731
    for phase, angle in PHASES:
        for jd in _roots(lambda t, a=angle: _wrap(elong(t) - a), jd0, jd1):
            out.append({"phase": phase, "sign": C.sign_of(_lon(jd, swe.MOON))["sign"], **_stamp(jd, tz_name)})
    return out


def _noon_positions(day: date, tz_name: str) -> tuple[float, list[dict]]:
    noon = datetime.combine(day, time(12)).replace(tzinfo=bt._zone(tz_name)).astimezone(timezone.utc)
    jd = C.julian_day(noon)
    out = []
    for name, body in BODIES:
        xx = C._calc(jd, body)
        out.append({"name": name, "longitude": round(xx[0] % 360, 6), "speed": round(xx[3], 6),
                    "retrograde": xx[3] < 0, **C.sign_of(xx[0])})
    return jd, out


def moon_phase_name(elongation: float) -> str:
    """Name of the Moon's phase from its elongation (Moon minus Sun, 0 to 360).

    The four main phases are instants, so their names are used only within 6° (about half a day) of exact;
    in between, the Moon is a crescent or gibbous.
    """
    e = elongation % 360
    for name, angle in (("new moon", 0), ("first quarter", 90), ("full moon", 180), ("last quarter", 270), ("new moon", 360)):
        if abs(e - angle) <= 6:
            return name
    return ["waxing crescent", "waxing gibbous", "waning gibbous", "waning crescent"][int(e // 90)]


def daily_sky(day: date, tz_name: str) -> dict:
    start, end = day_window(day, tz_name)
    jd0, jd1 = C.julian_day(start), C.julian_day(end)
    _, positions = _noon_positions(day, tz_name)
    by = {p["name"]: p for p in positions}
    elong = (by["Moon"]["longitude"] - by["Sun"]["longitude"]) % 360
    return {
        "date": day.isoformat(),
        "timezone": tz_name,
        "window": {"start_utc": start.isoformat(), "end_utc": end.isoformat()},
        "noon_positions": positions,
        "moon": {
            "sign_at_start": C.sign_of(_lon(jd0, swe.MOON))["sign"],
            "sign_at_end": C.sign_of(_lon(jd1, swe.MOON))["sign"],
            "phase_at_noon": moon_phase_name(elong),
            "illumination_pct_at_noon": round((1 - math.cos(math.radians(elong))) / 2 * 100, 1),
        },
        "ingresses": ingresses(jd0, jd1, tz_name),
        "aspects": exact_aspects(jd0, jd1, tz_name),
        "stations": stations(jd0, jd1, tz_name),
        "lunar_phases": lunar_phases(jd0, jd1, tz_name),
        "settings": {"zodiac": "tropical", "ephemeris": f"Swiss Ephemeris {swe.version}", "aspects": "exact, major five"},
    }


def solar_house(sign: str, body_sign: str) -> int:
    """House of a sign counted from the reader's Sun sign as the 1st house."""
    return (C.SIGNS.index(body_sign) - C.SIGNS.index(sign)) % 12 + 1


def sign_facts(sky: dict) -> dict:
    """Per Sun sign: where the day's events fall in that sign's solar houses."""
    noon = {p["name"]: p for p in sky["noon_positions"]}
    out = {}
    for sign in C.SIGNS:
        ruler = RULERS[sign]
        out[sign] = {
            "ruler": ruler,
            "ruler_position": {"sign": noon[ruler]["sign"], "house": solar_house(sign, noon[ruler]["sign"]),
                               "retrograde": noon[ruler]["retrograde"]},
            "moon": {"house_at_start": solar_house(sign, sky["moon"]["sign_at_start"]),
                     "house_at_end": solar_house(sign, sky["moon"]["sign_at_end"])},
            "in_your_sign": [p["name"] for p in sky["noon_positions"] if p["sign"] == sign],
            "ingresses": [{**e, "house": solar_house(sign, e["sign"])} for e in sky["ingresses"]],
            "aspects": [{**a, "involves_ruler": ruler in (a["a"], a["b"]),
                         # Signs at the exact moment, not at noon: the Moon (or a planet) may change sign that day.
                         "houses": [solar_house(sign, a["sign_a"]), solar_house(sign, a["sign_b"])]}
                        for a in sky["aspects"]],
            "stations": [{**s, "house": solar_house(sign, s["sign"]), "is_ruler": s["body"] == ruler}
                         for s in sky["stations"]],
            "lunar_phases": [{**p, "house": solar_house(sign, p["sign"])} for p in sky["lunar_phases"]],
        }
    return out


# ---------- Weekly and monthly facts ----------

PERIOD_SKIP = {"Moon"}  # the Moon changes sign every two to three days: listed by day, not as a weekly event


def period_sign_facts(start: date, days: int, tz_name: str) -> dict:
    """Per Sun sign, the events of `days` local days from `start`: sign changes, exact aspects, stations and lunar
    phases (the Moon's own sign changes and aspects left out), each with its solar house. The facts behind the
    weekly, monthly and love horoscopes; `horoscope_check.check_period` checks texts against the same days."""
    skies = [daily_sky(start + timedelta(days=i), tz_name) for i in range(days)]
    first = sign_facts(skies[0])
    merged: dict[str, dict] = {s: {"ruler": first[s]["ruler"], "ruler_position_at_start": first[s]["ruler_position"],
                                   "in_your_sign_at_start": first[s]["in_your_sign"], "ingresses": [], "aspects": [],
                                   "stations": [], "lunar_phases": []} for s in C.SIGNS}
    for day in skies:
        facts = sign_facts(day)
        for s in C.SIGNS:
            f, m = facts[s], merged[s]
            m["ingresses"] += [e for e in f["ingresses"] if e["body"] not in PERIOD_SKIP]
            m["aspects"] += [a for a in f["aspects"] if not ({a["a"], a["b"]} & PERIOD_SKIP)]
            m["stations"] += f["stations"]
            m["lunar_phases"] += f["lunar_phases"]
    end = start + timedelta(days=days - 1)
    return {"start": start.isoformat(), "end": end.isoformat(), "days": days, "timezone": tz_name, "signs": merged}
