"""Western natal chart from the Swiss Ephemeris.

Every convention here is listed in docs/CALCULATIONS.md. Change both together.
"""
import os
import threading
from dataclasses import dataclass
from datetime import date, datetime, time

import swisseph as swe

import birth_time as bt

EPHE_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ephe")
REQUIRED_EPHE_FILES = ("sepl_18.se1", "semo_18.se1", "seas_18.se1")

SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
         "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"]

PLANETS = [
    ("Sun", swe.SUN), ("Moon", swe.MOON), ("Mercury", swe.MERCURY), ("Venus", swe.VENUS),
    ("Mars", swe.MARS), ("Jupiter", swe.JUPITER), ("Saturn", swe.SATURN),
    ("Uranus", swe.URANUS), ("Neptune", swe.NEPTUNE), ("Pluto", swe.PLUTO),
]
NODE_IDS = {"true": swe.TRUE_NODE, "mean": swe.MEAN_NODE}
CHIRON = ("Chiron", swe.CHIRON)
LILITH = ("Lilith", swe.MEAN_APOG)  # Black Moon Lilith, mean lunar apogee

HOUSE_SYSTEMS = {"placidus": b"P", "whole_sign": b"W", "koch": b"K", "equal": b"E", "porphyry": b"O"}
POLAR_FALLBACK = "porphyry"  # used when Placidus or Koch cannot be computed (polar latitudes)

ASPECTS = [("conjunction", 0), ("sextile", 60), ("square", 90), ("trine", 120), ("opposition", 180)]
LUMINARY_ORB = 8.0  # either body is the Sun or the Moon
DEFAULT_ORB = 6.0
ASPECT_BODIES = ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn",
                 "Uranus", "Neptune", "Pluto", "North Node", "Chiron", "Ascendant", "Midheaven"]

FLAGS = swe.FLG_SWIEPH | swe.FLG_SPEED

_thread_state = threading.local()


class EphemerisMissing(RuntimeError):
    """The Swiss Ephemeris data files are not being used. Never fall back silently."""


def _ensure_ephe():
    # Swiss Ephemeris keeps its path per thread; FastAPI runs sync handlers in a thread pool.
    if not getattr(_thread_state, "ephe_set", False):
        swe.set_ephe_path(EPHE_PATH)
        _thread_state.ephe_set = True


def ephemeris_ready() -> bool:
    """True only if every data file exists and a test calculation actually used them."""
    if not all(os.path.isfile(os.path.join(EPHE_PATH, f)) for f in REQUIRED_EPHE_FILES):
        return False
    try:
        _calc(swe.julday(2000, 1, 1, 12), swe.MOON)
        _calc(swe.julday(2000, 1, 1, 12), swe.CHIRON)
    except EphemerisMissing:
        return False
    return True


def _calc(jd_ut: float, body: int):
    _ensure_ephe()
    xx, retflag = swe.calc_ut(jd_ut, body, FLAGS)
    if not retflag & swe.FLG_SWIEPH:
        raise EphemerisMissing(f"Swiss Ephemeris files not used for body {body}; check {EPHE_PATH}")
    return xx


def julian_day(utc: datetime) -> float:
    h = utc.hour + utc.minute / 60 + (utc.second + utc.microsecond / 1e6) / 3600
    return swe.julday(utc.year, utc.month, utc.day, h, swe.GREG_CAL)


def sign_of(lon: float) -> dict:
    lon %= 360
    idx = int(lon // 30)
    within = lon - idx * 30
    deg = int(within)
    minutes = int(round((within - deg) * 60))
    if minutes == 60:  # display rounding only
        deg, minutes = deg + 1, 0
    return {"sign": SIGNS[idx], "sign_index": idx, "degree": round(within, 4),
            "display": f"{deg}°{minutes:02d}′ {SIGNS[idx]}"}


def house_of(lon: float, cusps: list[float]) -> int:
    lon %= 360
    for i in range(12):
        start, end = cusps[i], cusps[(i + 1) % 12]
        span = (end - start) % 360
        if (lon - start) % 360 < span:
            return i + 1
    return 12  # unreachable with valid cusps


def compute_houses(jd_ut: float, lat: float, lon: float, system: str):
    """Return (cusps, asc, mc, system_used, fallback_reason)."""
    if system not in HOUSE_SYSTEMS:
        raise ValueError(f"Unknown house system: {system}")
    _ensure_ephe()
    used, reason = system, None
    try:
        cusps, ascmc = swe.houses_ex(jd_ut, lat, lon, HOUSE_SYSTEMS[system])
    except swe.Error:
        used = POLAR_FALLBACK
        reason = f"{system} houses cannot be calculated at latitude {lat:.2f}°, so {POLAR_FALLBACK} is used"
        cusps, ascmc = swe.houses_ex(jd_ut, lat, lon, HOUSE_SYSTEMS[POLAR_FALLBACK])
    return [c % 360 for c in cusps[:12]], ascmc[0] % 360, ascmc[1] % 360, used, reason


def _sep(a: float, b: float) -> float:
    d = abs(a - b) % 360
    return 360 - d if d > 180 else d


def find_aspects(points: dict[str, dict]) -> list[dict]:
    """Major aspects between points ({name: {"lon", "speed"}}), with orb and applying/separating."""
    names = [n for n in ASPECT_BODIES if n in points]
    found = []
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            if {a, b} == {"Ascendant", "Midheaven"}:
                continue
            pa, pb = points[a], points[b]
            sep = _sep(pa["lon"], pb["lon"])
            max_orb = LUMINARY_ORB if {a, b} & {"Sun", "Moon"} else DEFAULT_ORB
            for name, angle in ASPECTS:
                orb = abs(sep - angle)
                if orb <= max_orb:
                    # Applying if the orb shrinks a moment later (speeds in degrees per day).
                    dt = 1 / 1440
                    later = _sep(pa["lon"] + pa["speed"] * dt, pb["lon"] + pb["speed"] * dt)
                    found.append({"a": a, "b": b, "aspect": name, "angle": angle,
                                  "orb": round(orb, 4), "applying": abs(later - angle) < orb})
                    break
    found.sort(key=lambda x: x["orb"])
    return found


@dataclass
class ChartSettings:
    house_system: str = "placidus"
    node: str = "true"


def _point(name: str, lon: float, speed: float, cusps: list[float] | None) -> dict:
    p = {"name": name, "longitude": round(lon % 360, 6), "speed": round(speed, 6),
         "retrograde": speed < 0, **sign_of(lon)}
    if cusps is not None:
        p["house"] = house_of(lon, cusps)
    return p


def natal_chart(birth_date: date, birth_time: time | None, tz_name: str, lat: float, lon: float,
                settings: ChartSettings | None = None, ambiguous: str | None = None) -> dict:
    settings = settings or ChartSettings()
    if settings.node not in NODE_IDS:
        raise ValueError(f"Unknown node type: {settings.node}")
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        raise ValueError("Latitude must be within ±90 and longitude within ±180")

    moment = bt.resolve(birth_date, birth_time, tz_name, ambiguous)
    jd = julian_day(moment.utc)

    cusps = asc = mc = None
    house_info = None
    if moment.time_known:
        cusps, asc, mc, used, reason = compute_houses(jd, lat, lon, settings.house_system)
        house_info = {"requested": settings.house_system, "used": used, "fallback_reason": reason,
                      "cusps": [{"house": i + 1, "longitude": round(c, 6), **sign_of(c)} for i, c in enumerate(cusps)]}

    bodies = []
    raw = {}
    for name, pid in PLANETS + [("North Node", NODE_IDS[settings.node]), CHIRON, LILITH]:
        xx = _calc(jd, pid)
        raw[name] = {"lon": xx[0], "speed": xx[3]}
        bodies.append(_point(name, xx[0], xx[3], cusps))
    south = (raw["North Node"]["lon"] + 180) % 360
    bodies.append(_point("South Node", south, raw["North Node"]["speed"], cusps))

    angles = None
    if moment.time_known:
        # The angles move about 360° a sidereal day; speed is only used for applying/separating.
        raw["Ascendant"] = {"lon": asc, "speed": 360.9856}
        raw["Midheaven"] = {"lon": mc, "speed": 360.9856}
        sun, moon = raw["Sun"]["lon"], raw["Moon"]["lon"]
        day_chart = (sun - asc) % 360 >= 180  # Sun above the horizon (houses 7 to 12)
        fortune = (asc + moon - sun) % 360 if day_chart else (asc + sun - moon) % 360
        angles = {
            "ascendant": {"longitude": round(asc, 6), **sign_of(asc)},
            "midheaven": {"longitude": round(mc, 6), **sign_of(mc)},
            "descendant": {"longitude": round((asc + 180) % 360, 6), **sign_of(asc + 180)},
            "imum_coeli": {"longitude": round((mc + 180) % 360, 6), **sign_of(mc + 180)},
        }
        bodies.append({**_point("Part of Fortune", fortune, 0.0, cusps), "retrograde": False,
                       "formula": "day" if day_chart else "night"})

    moon_range = None
    if not moment.time_known:
        start, end = bt.local_day_bounds(birth_date, tz_name)
        m0 = _calc(julian_day(start), swe.MOON)[0]
        m1 = _calc(julian_day(end), swe.MOON)[0]
        moon_range = {"start": sign_of(m0), "end": sign_of(m1),
                      "sign_changes": int(m0 // 30) != int(m1 // 30)}

    return {
        "input": {"date": birth_date.isoformat(), "time": birth_time.strftime("%H:%M") if birth_time else None,
                  "timezone": tz_name, "latitude": lat, "longitude": lon},
        "moment": {"local": moment.local.isoformat(), "utc": moment.utc.isoformat(),
                   "utc_offset": bt.format_offset(moment.local), "julian_day_ut": jd},
        "time_known": moment.time_known,
        "settings": {"zodiac": "tropical", "house_system": settings.house_system, "node": settings.node,
                     "lilith": "mean", "ephemeris": "Swiss Ephemeris " + swe.version},
        "bodies": bodies,
        "angles": angles,
        "houses": house_info,
        "aspects": find_aspects(raw),
        "moon_range": moon_range,
    }


def big_three(chart: dict) -> dict:
    by_name = {b["name"]: b for b in chart["bodies"]}
    rising = chart["angles"]["ascendant"]["sign"] if chart["angles"] else None
    moon_sure = chart["time_known"] or not chart["moon_range"]["sign_changes"]
    return {
        "sun": by_name["Sun"]["sign"],
        "moon": by_name["Moon"]["sign"] if moon_sure else None,
        "moon_options": None if moon_sure else [chart["moon_range"]["start"]["sign"], chart["moon_range"]["end"]["sign"]],
        "rising": rising,
    }
