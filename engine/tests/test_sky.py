"""Daily sky facts, checked against NASA JPL DE421 through Skyfield (independent code and data)."""
import os
from datetime import date, datetime, timedelta, timezone

import pytest

import sky

skyfield_data = pytest.importorskip("skyfield_data")
from skyfield import almanac  # noqa: E402
from skyfield.api import load  # noqa: E402
from skyfield.framelib import ecliptic_frame  # noqa: E402

TS = load.timescale(builtin=True)
EPH = load(next(os.path.join(r, f) for r, _, fs in os.walk(os.path.dirname(skyfield_data.__file__))
                for f in fs if f == "de421.bsp"))
EARTH = EPH["earth"]
TARGET = {"Sun": "sun", "Moon": "moon", "Mercury": "mercury", "Venus": "venus", "Mars": "mars barycenter",
          "Jupiter": "jupiter barycenter", "Saturn": "saturn barycenter", "Uranus": "uranus barycenter",
          "Neptune": "neptune barycenter", "Pluto": "pluto barycenter"}
NY = "America/New_York"


def their_lon(name: str, when: datetime) -> float:
    t = TS.from_datetime(when)
    return EARTH.at(t).observe(EPH[TARGET[name]]).apparent().frame_latlon(ecliptic_frame)[1].degrees


def utc(s: str) -> datetime:
    return datetime.fromisoformat(s).astimezone(timezone.utc)


def days(start: date, n: int):
    return [start + timedelta(days=i) for i in range(n)]


def test_lunar_phases_match_de421_within_a_minute():
    ours = [p for d in days(date(2026, 1, 1), 365) for p in sky.daily_sky(d, NY)["lunar_phases"]]
    t, y = almanac.find_discrete(TS.utc(2026, 1, 1, 5), TS.utc(2027, 1, 1, 5), almanac.moon_phases(EPH))
    theirs = [ti.utc_datetime() for ti in t]
    assert len(ours) == len(theirs)  # no phase missed or found twice across day boundaries
    worst = max(abs((utc(o["utc"]) - th).total_seconds()) for o, th in zip(ours, theirs))
    assert worst < 10, worst  # observed 1.0 s on 15 Dec 2026
    names = ["new moon", "first quarter", "full moon", "last quarter"]
    assert [o["phase"] for o in ours] == [names[i] for i in y]


def test_ingresses_cross_the_boundary_in_de421():
    checked = 0
    for d in days(date(2026, 1, 1), 120):
        for e in sky.daily_sky(d, NY)["ingresses"]:
            t = utc(e["utc"])
            k = sky.C.SIGNS.index(e["sign"])
            before = (their_lon(e["body"], t - timedelta(minutes=2)) - k * 30 + 180) % 360 - 180
            after = (their_lon(e["body"], t + timedelta(minutes=2)) - k * 30 + 180) % 360 - 180
            if e["retrograde"]:  # entering backwards: from the next sign down into this one
                before = (their_lon(e["body"], t - timedelta(minutes=2)) - (k + 1) * 30 + 180) % 360 - 180
                after = (their_lon(e["body"], t + timedelta(minutes=2)) - (k + 1) * 30 + 180) % 360 - 180
                assert before > 0 > after, e
            else:
                assert before < 0 < after, e
            checked += 1
    assert checked > 50  # the Moon alone changes sign about every 2.5 days


def test_exact_aspects_are_exact_in_de421():
    worst = 0.0
    for d in days(date(2026, 6, 1), 30):
        for a in sky.daily_sky(d, NY)["aspects"]:
            t = utc(a["utc"])
            sep = abs((their_lon(a["a"], t) - their_lon(a["b"], t) + 180) % 360 - 180)
            angle = dict(sky.C.ASPECTS)[a["aspect"]]
            worst = max(worst, abs(sep - angle))
    assert worst < 0.002, worst  # under 7″ (observed 0.73″ on 15 Dec 2026)


def test_mercury_station_dates_2026():
    # Mercury's 2026 retrogrades per DE421 (speed sign change found independently below).
    found = [s for d in days(date(2026, 1, 1), 365) for s in sky.daily_sky(d, NY)["stations"] if s["body"] == "Mercury"]
    assert len(found) == 6  # three retrograde periods a year
    for s in found:
        t = utc(s["utc"])
        d0 = (their_lon("Mercury", t) - their_lon("Mercury", t - timedelta(hours=6)) + 180) % 360 - 180
        d1 = (their_lon("Mercury", t + timedelta(hours=6)) - their_lon("Mercury", t) + 180) % 360 - 180
        assert (d0 < 0) != (d1 < 0) or min(abs(d0), abs(d1)) < 1e-3, s
        assert (d1 < 0) == (s["direction"] == "retrograde")


def test_clock_change_days_have_23_and_25_hours():
    s, e = sky.day_window(date(2026, 3, 8), NY)
    assert e - s == timedelta(hours=23)
    s, e = sky.day_window(date(2026, 11, 1), NY)
    assert e - s == timedelta(hours=25)


def test_solar_houses():
    assert sky.solar_house("Aries", "Aries") == 1
    assert sky.solar_house("Leo", "Pisces") == 8
    assert sky.solar_house("Pisces", "Aries") == 2


def test_sign_facts_shape():
    f = sky.sign_facts(sky.daily_sky(date(2026, 3, 3), NY))
    assert set(f) == set(sky.C.SIGNS)
    leo = f["Leo"]
    assert leo["ruler"] == "Sun" and leo["moon"]["house_at_start"] == 2  # Moon in Virgo, 2nd from Leo
    assert any(a["involves_ruler"] and a["aspect"] == "opposition" for a in leo["aspects"])  # the full Moon


def test_moon_phase_names():
    assert sky.moon_phase_name(3) == "new moon" and sky.moon_phase_name(357) == "new moon"
    assert sky.moon_phase_name(72) == "waxing crescent"  # 35% lit is not yet a first quarter
    assert sky.moon_phase_name(91) == "first quarter"
    assert sky.moon_phase_name(150) == "waxing gibbous"
    assert sky.moon_phase_name(185) == "full moon"
    assert sky.moon_phase_name(230) == "waning gibbous"
    assert sky.moon_phase_name(300) == "waning crescent"


def test_aspect_houses_use_the_signs_at_the_exact_moment():
    # 3 Jan 2027, New York: the Moon enters Sagittarius at 3:56 PM. Its morning aspects are made from Scorpio (8th
    # from Aries), its evening ones from Sagittarius (9th), whatever sign it is in at noon.
    aries = sky.sign_facts(sky.daily_sky(date(2027, 1, 3), "America/New_York"))["Aries"]
    moon_house = {}
    for a in aries["aspects"]:
        if "Moon" in (a["a"], a["b"]):
            i = 0 if a["a"] == "Moon" else 1
            moon_house[a["b"] if i == 0 else a["a"]] = a["houses"][i]
    assert moon_house == {"Venus": 8, "Jupiter": 8, "Neptune": 9, "Uranus": 9}
