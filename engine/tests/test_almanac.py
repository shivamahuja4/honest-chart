"""The 2026-2028 almanac, checked against NASA JPL DE421 through Skyfield (independent code and data)."""
import os
from datetime import datetime, timedelta, timezone

import pytest

import almanac as A

skyfield_data = pytest.importorskip("skyfield_data")
from skyfield import almanac as sf_almanac, eclipselib  # noqa: E402
from skyfield.api import load  # noqa: E402
from skyfield.framelib import ecliptic_frame  # noqa: E402

TS = load.timescale(builtin=True)
EPH = load(next(os.path.join(r, f) for r, _, fs in os.walk(os.path.dirname(skyfield_data.__file__))
                for f in fs if f == "de421.bsp"))
EARTH = EPH["earth"]
TARGET = {"Sun": "sun", "Moon": "moon", "Mercury": "mercury", "Venus": "venus", "Mars": "mars barycenter",
          "Jupiter": "jupiter barycenter", "Saturn": "saturn barycenter", "Uranus": "uranus barycenter",
          "Neptune": "neptune barycenter", "Pluto": "pluto barycenter"}
SIGNS = A.C.SIGNS
DATA = A.almanac()


def lon(name: str, when: datetime) -> float:
    t = TS.from_datetime(when)
    return EARTH.at(t).observe(EPH[TARGET[name]]).apparent().frame_latlon(ecliptic_frame)[1].degrees % 360


def utc(s: str) -> datetime:
    return datetime.fromisoformat(s).astimezone(timezone.utc)


def side(name: str, when: datetime, boundary: float) -> float:
    return (lon(name, when) - boundary + 180) % 360 - 180


def test_window_is_fixed():
    assert DATA["window"] == {"start": "2026-01-01T00:00:00+00:00", "end": "2029-01-01T00:00:00+00:00"}


@pytest.mark.parametrize("name", [n for n, _ in A.C.PLANETS])
def test_sign_periods_are_continuous_and_cross_in_de421(name):
    periods = DATA["sign_periods"][name]
    assert periods[0]["start"] is None and periods[-1]["end"] is None
    for prev, cur in zip(periods, periods[1:]):
        assert prev["end"] == cur["start"]
        assert prev["sign"] != cur["sign"]
        t = utc(cur["start"])
        k = SIGNS.index(cur["sign"])
        # Forward entry crosses the sign's first degree; a retrograde entry crosses the next sign's first degree.
        boundary = ((k + 1) * 30.0 if cur["retrograde_entry"] else k * 30.0) % 360
        margin = timedelta(minutes=2 if name == "Moon" else 20)
        before, after = side(name, t - margin, boundary), side(name, t + margin, boundary)
        if cur["retrograde_entry"]:
            assert before > 0 > after, cur
        else:
            assert before < 0 < after, cur


def test_sun_cardinal_ingresses_are_de421_equinoxes_and_solstices():
    t, y = sf_almanac.find_discrete(TS.utc(2026, 1, 1), TS.utc(2029, 1, 1), sf_almanac.seasons(EPH))
    theirs = [(ti.utc_datetime(), ["Aries", "Cancer", "Libra", "Capricorn"][yi]) for ti, yi in zip(t, y)]
    ours = [p for p in DATA["sign_periods"]["Sun"] if p["sign"] in ("Aries", "Cancer", "Libra", "Capricorn") and p["start"]]
    assert len(ours) == len(theirs) == 12
    for o, (when, sign) in zip(ours, theirs):
        assert o["sign"] == sign
        assert abs((utc(o["start"]) - when).total_seconds()) < 60, (o, when)


def test_venus_retrograde_re_entry_2026():
    # Venus turns retrograde in Scorpio in October 2026 and slips back into Libra.
    assert any(p["sign"] == "Libra" and p["retrograde_entry"] and p["start"].startswith("2026-10")
               for p in DATA["sign_periods"]["Venus"])


@pytest.mark.parametrize("name", A.STATION_BODIES)
def test_stations_turn_in_de421(name):
    for p in DATA["retrogrades"][name]:
        for key, turning in (("station_retrograde", "retrograde"), ("station_direct", "direct")):
            if p[key] is None:
                continue
            t = utc(p[key])
            span = timedelta(days=2 if name in ("Mercury", "Venus", "Mars") else 6)
            # Before a retrograde station the planet moves forward, after it backward (and the reverse).
            before = (lon(name, t) - lon(name, t - span) + 180) % 360 - 180
            after = (lon(name, t + span) - lon(name, t) + 180) % 360 - 180
            if turning == "retrograde":
                assert before > 0 > after, (name, p)
            else:
                assert before < 0 < after, (name, p)


def test_mercury_retrogrades_2026_match_the_daily_sky():
    starts = [p["station_retrograde"][:10] for p in DATA["retrogrades"]["Mercury"] if p["station_retrograde"]]
    assert starts[:3] == ["2026-02-26", "2026-06-29", "2026-10-24"]
    assert len(DATA["retrogrades"]["Mercury"]) == 9  # three a year


def test_new_and_full_moons_match_de421():
    t, y = sf_almanac.find_discrete(TS.utc(2026, 1, 1), TS.utc(2029, 1, 1), sf_almanac.moon_phases(EPH))
    theirs = [(ti.utc_datetime(), {0: "new moon", 2: "full moon"}[yi]) for ti, yi in zip(t, y) if yi in (0, 2)]
    ours = DATA["lunations"]
    assert len(ours) == len(theirs) == 75
    worst = 0.0
    for o, (when, phase) in zip(ours, theirs):
        assert o["phase"] == phase
        worst = max(worst, abs((utc(o["utc"]) - when).total_seconds()))
    assert worst < 10, worst


def test_lunar_eclipses_match_de421():
    t, y, _ = eclipselib.lunar_eclipses(TS.utc(2026, 1, 1), TS.utc(2029, 1, 1), EPH)
    theirs = [(ti.utc_datetime(), eclipselib.LUNAR_ECLIPSES[yi].lower()) for ti, yi in zip(t, y)]
    ours = [e for e in DATA["eclipses"] if e["kind"] == "lunar"]
    assert len(ours) == len(theirs)
    for o, (when, kind) in zip(ours, theirs):
        assert o["type"] == kind, (o, kind)
        assert abs((utc(o["utc"]) - when).total_seconds()) < 120, (o, when)


def test_solar_eclipses_fall_on_de421_new_moons_near_a_node():
    t, y = sf_almanac.find_discrete(TS.utc(2026, 1, 1), TS.utc(2029, 1, 1), sf_almanac.moon_phases(EPH))
    new_moons = [ti.utc_datetime() for ti, yi in zip(t, y) if yi == 0]
    ours = [e for e in DATA["eclipses"] if e["kind"] == "solar"]
    # NASA's eclipse catalogue lists six solar eclipses in 2026-2028 (two a year).
    assert [o["utc"][:10] for o in ours] == ["2026-02-17", "2026-08-12", "2027-02-06", "2027-08-02", "2028-01-26",
                                            "2028-07-22"]
    assert [o["type"] for o in ours] == ["annular", "total", "annular", "total", "annular", "total"]
    for o in ours:
        when = utc(o["utc"])
        nearest = min(new_moons, key=lambda n: abs((n - when).total_seconds()))
        assert abs((nearest - when).total_seconds()) < 3 * 3600, o
        moon_lat = EARTH.at(TS.from_datetime(when)).observe(EPH["moon"]).apparent().frame_latlon(ecliptic_frame)[0]
        assert abs(moon_lat.degrees) < 1.6, o  # an eclipse needs the Moon within about 1.5° of the ecliptic
