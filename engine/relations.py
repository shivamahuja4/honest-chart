"""Charts compared with other charts: synastry (two people) and personal transits (today's sky on a birth chart).

Conventions and evidence: docs/CALCULATIONS.md ("Synastry" and "Personal transits").
"""
from datetime import date, datetime, time, timedelta, timezone

import swisseph as swe

import chart as C
import birth_time as bt
from sky import BODIES, _bisect, _lon, _roots, _speed, _stamp, _wrap, day_window

ANGLES = ("Ascendant", "Midheaven")
TRANSIT_ORB = 1.0  # a slow transit is "on" while within 1° of exact, the usual working orb


def _points(chart: dict) -> dict[str, dict]:
    """The chart's aspecting points: Sun to Pluto, plus the Ascendant and Midheaven when the time is known."""
    out = {b["name"]: {"lon": b["longitude"], "speed": b["speed"], "sign": b["sign"], "house": b.get("house")}
           for b in chart["bodies"] if b["name"] in C.ASPECT_BODIES}
    if chart["angles"]:
        for name, key in (("Ascendant", "ascendant"), ("Midheaven", "midheaven")):
            p = chart["angles"][key]
            out[name] = {"lon": p["longitude"], "speed": 0.0, "sign": p["sign"], "house": None}
    return out


def _house(lon: float, chart: dict) -> int | None:
    if not chart["houses"]:
        return None
    return C.house_of(lon, [c["longitude"] for c in chart["houses"]["cusps"]])


# ---------- Synastry ----------

def synastry(a: dict, b: dict) -> dict:
    """Aspects between person A's points and person B's, and where each person's planets fall in the other's houses.

    Orbs follow the natal convention (8° when the Sun or Moon is involved, 6° otherwise), so a synastry aspect
    means the same thing as a natal one. No score: the site doesn't turn a relationship into a number.
    """
    pa, pb = _points(a), _points(b)
    aspects = []
    for na, x in pa.items():
        for nb, y in pb.items():
            if na in ANGLES and nb in ANGLES:
                continue
            sep = C._sep(x["lon"], y["lon"])
            max_orb = C.LUMINARY_ORB if {na, nb} & {"Sun", "Moon"} else C.DEFAULT_ORB
            for name, angle in C.ASPECTS:
                orb = abs(sep - angle)
                if orb <= max_orb:
                    aspects.append({"a": na, "b": nb, "aspect": name, "angle": angle, "orb": round(orb, 4),
                                    "a_sign": x["sign"], "b_sign": y["sign"]})
                    break
    aspects.sort(key=lambda s: s["orb"])

    def overlay(src: dict, dst: dict) -> list[dict] | None:
        if not dst["houses"]:
            return None
        return [{"body": bd["name"], "sign": bd["sign"], "house": _house(bd["longitude"], dst)}
                for bd in src["bodies"] if bd["name"] in C.ASPECT_BODIES]

    return {
        "aspects": aspects,
        "a_in_b_houses": overlay(a, b),
        "b_in_a_houses": overlay(b, a),
        "moon_uncertain": {"a": not a["time_known"], "b": not b["time_known"]},
        "settings": {"orbs": {"sun_or_moon": C.LUMINARY_ORB, "other": C.DEFAULT_ORB}},
    }


# ---------- Personal transits ----------

def _transit_points(natal: dict) -> dict[str, dict]:
    """Natal points that transits are measured to. With no birth time the natal Moon is left out: it could be up to
    about 7° either side of its noon position, so any date or time given for it would be made up."""
    pts = _points(natal)
    if not natal["time_known"]:
        pts.pop("Moon")
    return pts


def transits(natal: dict, day: date, tz_name: str) -> dict:
    """Today's sky on one birth chart, for the local day `day` in `tz_name` (where the person is now).

    - exact: every moment today a transiting body (Sun to Pluto) makes an exact major aspect to a natal point.
    - active: slower transits (Sun to Pluto, not the Moon) within 1° of exact at local noon, with applying or
      separating. The Moon is fast, so only its exact contacts are listed.
    - positions: each transiting body at noon, with the natal house it is passing through when the birth time is known.
    """
    C._ensure_ephe()
    start, end = day_window(day, tz_name)
    jd0, jd1 = C.julian_day(start), C.julian_day(end)
    noon = C.julian_day(datetime.combine(day, time(12)).replace(tzinfo=bt._zone(tz_name)).astimezone(timezone.utc))
    natal_pts = _transit_points(natal)

    exact = []
    for tname, tid in BODIES:
        for nname, n in natal_pts.items():
            for aspect, angle in C.ASPECTS:
                for target in ([angle] if angle in (0, 180) else [angle, -angle]):
                    f = lambda t, x=n["lon"] + target: _wrap(_lon(t, tid) - x)  # noqa: E731
                    for jd in _roots(f, jd0, jd1):
                        exact.append({"transit": tname, "natal": nname, "aspect": aspect,
                                      "natal_sign": n["sign"], **_stamp(jd, tz_name)})
    exact.sort(key=lambda e: e["utc"])

    active, positions = [], []
    for tname, tid in BODIES:
        xx = C._calc(noon, tid)
        lon, speed = xx[0] % 360, xx[3]
        positions.append({"name": tname, "longitude": round(lon, 6), "retrograde": speed < 0, **C.sign_of(lon),
                          "natal_house": _house(lon, natal)})
        if tname == "Moon":
            continue
        for nname, n in natal_pts.items():
            sep = C._sep(lon, n["lon"])
            for aspect, angle in C.ASPECTS:
                orb = abs(sep - angle)
                if orb <= TRANSIT_ORB:
                    later = C._sep(lon + speed / 1440, n["lon"])
                    active.append({"transit": tname, "natal": nname, "aspect": aspect, "orb": round(orb, 4),
                                   "applying": abs(later - angle) < orb, "retrograde": speed < 0,
                                   "natal_sign": n["sign"], "transit_sign": C.sign_of(lon)["sign"]})
                    break
    active.sort(key=lambda s: s["orb"])
    moon_start, moon_end = _lon(jd0, swe.MOON) % 360, _lon(jd1, swe.MOON) % 360
    return {
        "date": day.isoformat(),
        "timezone": tz_name,
        "time_known": natal["time_known"],
        "exact": exact,
        "active": active,
        "positions": positions,
        "moon": {"sign_at_start": C.sign_of(moon_start)["sign"], "sign_at_end": C.sign_of(moon_end)["sign"],
                 "house_at_start": _house(moon_start, natal), "house_at_end": _house(moon_end, natal)},
        "settings": {"orb_active": TRANSIT_ORB, "aspects": "exact, major five"},
    }


AHEAD_STEP = 0.25  # days between samples; no body but the Moon moves more than about 0.6° in six hours


def month_ahead(natal: dict, start: date, days: int, tz_name: str) -> dict:
    """What is coming up on one birth chart, for `days` local days from `start`.

    - exact: every moment a transiting Sun or planet (not the Moon) makes an exact major aspect to a natal point.
    - houses: every moment one of them moves into another natal house (needs a birth time). A retrograde planet
      moves back into the house before.
    - moons: new and full Moons, with the natal house each falls in.

    Longitudes are sampled once per body and only the crossings are bisected (to the second), so a month costs
    about as much as one day of `transits`.
    """
    C._ensure_ephe()
    jd0 = C.julian_day(day_window(start, tz_name)[0])
    jd1 = C.julian_day(day_window(start + timedelta(days=days - 1), tz_name)[1])
    n = max(1, round((jd1 - jd0) / AHEAD_STEP))
    grid = [jd0 + (jd1 - jd0) * k / n for k in range(n + 1)]

    def crossings(f, samples: list[float], target: float) -> list[float]:
        out, d = [], [_wrap(x - target) for x in samples]
        for k in range(n):
            if (d[k] < 0) != (d[k + 1] < 0) and abs(d[k]) < 90 and abs(d[k + 1]) < 90:
                out.append(_bisect(lambda t: _wrap(f(t) - target), grid[k], grid[k + 1], d[k]))
        return out

    natal_pts = _transit_points(natal)
    exact, houses, moons = [], [], []
    for tname, tid in BODIES:
        if tname == "Moon":
            continue
        lon = lambda t, b=tid: _lon(t, b)  # noqa: E731
        samples = [lon(t) for t in grid]
        for nname, p in natal_pts.items():
            for aspect, angle in C.ASPECTS:
                for target in ([angle] if angle in (0, 180) else [angle, -angle]):
                    for jd in crossings(lon, samples, p["lon"] + target):
                        exact.append({"transit": tname, "natal": nname, "aspect": aspect, "natal_sign": p["sign"],
                                      "transit_sign": C.sign_of(lon(jd))["sign"], "retrograde": _speed(jd, tid) < 0,
                                      **_stamp(jd, tz_name)})
        for i, cusp in enumerate(natal["houses"]["cusps"] if natal["houses"] else []):
            for jd in crossings(lon, samples, cusp["longitude"]):
                retro = _speed(jd, tid) < 0
                houses.append({"transit": tname, "house": (i - 1) % 12 + 1 if retro else i + 1, "retrograde": retro,
                               **_stamp(jd, tz_name)})

    elong = lambda t: _lon(t, swe.MOON) - _lon(t, swe.SUN)  # noqa: E731
    samples = [elong(t) for t in grid]
    for phase, angle in (("new moon", 0), ("full moon", 180)):
        for jd in crossings(elong, samples, angle):
            at = _lon(jd, swe.MOON) % 360
            moons.append({"phase": phase, **C.sign_of(at), "house": _house(at, natal), **_stamp(jd, tz_name)})

    for events in (exact, houses, moons):
        events.sort(key=lambda e: e["utc"])
    return {"start": start.isoformat(), "end": (start + timedelta(days=days - 1)).isoformat(), "timezone": tz_name,
            "exact": exact, "houses": houses, "moons": moons}


# ---------- Composite chart ----------

def _midpoint(a: float, b: float) -> float:
    """Midpoint on the shorter arc between two longitudes."""
    d = (b - a) % 360
    return (a + d / 2) % 360 if d <= 180 else (a + (d - 360) / 2) % 360


def composite(a: dict, b: dict) -> dict:
    """Midpoint composite: each point is the midpoint (shorter arc) of the two people's positions. The Ascendant
    and Midheaven are the midpoints of theirs, shown only when both birth times are known; no houses are cast."""
    pa, pb = _points(a), _points(b)
    names = [n for n in pa if n in pb]
    raw = {n: {"lon": _midpoint(pa[n]["lon"], pb[n]["lon"]), "speed": (pa[n]["speed"] + pb[n]["speed"]) / 2} for n in names}
    points = [{"name": n, "longitude": round(raw[n]["lon"], 6), **C.sign_of(raw[n]["lon"])} for n in names]
    aspects = [{k: v for k, v in x.items() if k != "applying"} for x in C.find_aspects(raw)]
    return {"points": points, "aspects": aspects,
            "moon_uncertain": not (a["time_known"] and b["time_known"]) and any(
                c["moon_range"] and c["moon_range"]["sign_changes"] for c in (a, b)),
            "settings": {"method": "midpoint", "orbs": "natal (8° Sun or Moon, 6° otherwise)"}}
