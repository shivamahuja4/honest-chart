"""The birth sky's altitudes, azimuths and star precession, against NASA JPL DE421 through Skyfield (independent code)."""
import datetime as dt
import json
import math
import pathlib

import pytest
from fastapi.testclient import TestClient

from test_crosscheck_de421 import EARTH, EPH, TARGETS, TS, samples, wrap

from skyfield.api import Star, wgs84  # noqa: E402
from skyfield.framelib import ecliptic_frame  # noqa: E402

import birth_sky as B  # noqa: E402
import chart as C  # noqa: E402
import main  # noqa: E402

client = TestClient(main.app)
BODY = {"date": "1969-07-20", "time": "22:56", "timezone": "America/New_York", "latitude": 28.3922, "longitude": -80.6077}


def _angle(alt1, az1, alt2, az2):
    a, b, c, d = map(math.radians, (alt1, az1, alt2, az2))
    return math.degrees(math.acos(min(1, math.sin(a) * math.sin(c) + math.cos(a) * math.cos(c) * math.cos(b - d))))


def test_altitude_and_azimuth_match_de421():
    worst = 0.0
    for t, lat, lon in samples(n=40, seed=3):
        # Both sides get UT1: before 1972 Skyfield's "UTC" drifts from it by tens of seconds, and the sky turns 15" a second.
        when = dt.datetime(2000, 1, 1, 12) + dt.timedelta(days=t.ut1 - 2451545)
        chart = C.natal_chart(when.date(), when.time(), "UTC", lat, lon)
        sky = B.birth_sky(chart)
        for name, target in TARGETS.items():
            # Geocentric direction turned into the local horizon, as the chart is geocentric.
            pos = EARTH.at(t).observe(EPH[target]).apparent()
            x, y, z = pos.frame_xyz(wgs84.latlon(lat, lon)).au  # north, east, up
            r = math.sqrt(x * x + y * y + z * z)
            alt, az = math.degrees(math.asin(z / r)), math.degrees(math.atan2(y, x)) % 360
            ours = sky["bodies"][name]
            worst = max(worst, _angle(alt, az, ours["altitude"], ours["azimuth"]))
            blat = pos.frame_latlon(ecliptic_frame)[0].degrees
            assert abs(blat - ours["latitude"]) < 0.001, name
            assert ours["distance_au"] == pytest.approx(r, rel=1e-3), name
    assert worst < 0.01, worst


def test_angles_sit_on_the_horizon():
    chart = client.post("/api/birth-sky", json=BODY).json()
    jd = chart["moment"]["julian_day_ut"]
    asc, _ = B._horizon(jd, BODY["latitude"], BODY["longitude"], chart["angles"]["ascendant"]["longitude"], 0)
    _, mc_az = B._horizon(jd, BODY["latitude"], BODY["longitude"], chart["angles"]["midheaven"]["longitude"], 0)
    assert abs(asc) < 0.001
    assert abs(wrap(mc_az - 180)) < 0.001  # the Midheaven is due south here


def test_precession_carries_stars_to_the_date():
    # J2000 catalogue positions of three bright stars near the zodiac, moved by precession in longitude only.
    # Under 0.1° over the range people are born in is far below what the picture can show.
    for ra, dec in ((68.98016, 16.50930), (152.09296, 11.96721), (201.29825, -11.16132)):  # Aldebaran, Regulus, Spica
        star = Star(ra_hours=ra / 15, dec_degrees=dec)
        eps = math.radians(23.4392911)
        a, d = math.radians(ra), math.radians(dec)
        lon0 = math.degrees(math.atan2(math.sin(a) * math.cos(eps) + math.tan(d) * math.sin(eps), math.cos(a)))
        for year in (1905, 1969, 2048):
            t = TS.utc(year, 7, 1)
            theirs = EARTH.at(t).observe(star).apparent().frame_latlon(ecliptic_frame)[1].degrees
            assert abs(wrap(lon0 + B.general_precession(t.tt) - theirs)) < 0.1


def test_without_a_birth_time_there_is_no_horizon():
    chart = client.post("/api/birth-sky", json={**BODY, "time": None}).json()
    assert chart["sky"]["sidereal_deg"] is None
    assert all(b["altitude"] is None and b["azimuth"] is None for b in chart["sky"]["bodies"].values())
    assert chart["sky"]["bodies"]["Moon"]["distance_au"] > 0


def test_points_that_are_not_bodies_have_no_distance():
    bodies = client.post("/api/birth-sky", json=BODY).json()["sky"]["bodies"]
    for name in ("North Node", "South Node", "Lilith", "Part of Fortune"):
        assert bodies[name]["distance_au"] is None


def test_the_sites_sample_sky_is_what_the_engine_gives():
    # web/src/lib/sampleSky.json is stored so the page needs no engine call. If this fails after a change to the engine,
    # write the new response into that file.
    path = pathlib.Path(__file__).parents[2] / "web/src/lib/sampleSky.json"
    ours = client.post("/api/birth-sky", json=BODY).json()
    stored = json.loads(path.read_text())
    assert ours.pop("settings")["house_system"] == stored.pop("settings")["house_system"]
    assert ours == stored
