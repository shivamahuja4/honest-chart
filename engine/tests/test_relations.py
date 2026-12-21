"""Synastry and personal transits (engine/relations.py), checked against NASA JPL DE421 through Skyfield."""
import os
from datetime import date, datetime, time, timezone

import pytest
from fastapi.testclient import TestClient

import chart as C
import relations as R
from main import app

skyfield_data = pytest.importorskip("skyfield_data")
from skyfield.api import load  # noqa: E402
from skyfield.framelib import ecliptic_frame  # noqa: E402

TS = load.timescale(builtin=True)
EPH = load(next(os.path.join(r, f) for r, _, fs in os.walk(os.path.dirname(skyfield_data.__file__))
                for f in fs if f == "de421.bsp"))
EARTH = EPH["earth"]
TARGET = {"Sun": "sun", "Moon": "moon", "Mercury": "mercury", "Venus": "venus", "Mars": "mars barycenter",
          "Jupiter": "jupiter barycenter", "Saturn": "saturn barycenter", "Uranus": "uranus barycenter",
          "Neptune": "neptune barycenter", "Pluto": "pluto barycenter"}
ANGLE = dict(C.ASPECTS)
client = TestClient(app)

A = C.natal_chart(date(1990, 7, 15), time(9, 0), "Europe/London", 51.5074, -0.1278)
B = C.natal_chart(date(1992, 3, 3), None, "America/New_York", 40.7128, -74.006)
B_TIMED = C.natal_chart(date(1992, 3, 3), time(18, 45), "America/New_York", 40.7128, -74.006)


def lon(name: str, when: datetime) -> float:
    return EARTH.at(TS.from_datetime(when)).observe(EPH[TARGET[name]]).apparent().frame_latlon(ecliptic_frame)[1].degrees % 360


def sep(x: float, y: float) -> float:
    d = abs(x - y) % 360
    return 360 - d if d > 180 else d


def utc(s: str) -> datetime:
    return datetime.fromisoformat(s).astimezone(timezone.utc)


def test_synastry_aspects_hold_in_de421():
    s = R.synastry(A, B_TIMED)
    ta, tb = utc(A["moment"]["utc"]), utc(B_TIMED["moment"]["utc"])
    planets = [x for x in s["aspects"] if x["a"] in TARGET and x["b"] in TARGET]
    assert len(planets) > 10
    for x in planets:
        orb = abs(sep(lon(x["a"], ta), lon(x["b"], tb)) - ANGLE[x["aspect"]])
        assert abs(orb - x["orb"]) < 5 / 3600, x  # same orb within 5″
        assert orb <= (8 if {x["a"], x["b"]} & {"Sun", "Moon"} else 6) + 5 / 3600


def test_synastry_house_overlays_need_the_other_birth_time():
    s = R.synastry(A, B)
    assert s["a_in_b_houses"] is None and len(s["b_in_a_houses"]) == 12  # Sun to Pluto, North Node, Chiron
    assert s["moon_uncertain"] == {"a": False, "b": True}
    assert all(1 <= h["house"] <= 12 for h in R.synastry(A, B_TIMED)["a_in_b_houses"])


def test_transits_exact_moments_hit_the_aspect_in_de421():
    tr = R.transits(A, date(2026, 12, 21), "America/New_York")
    natal_t = utc(A["moment"]["utc"])
    planets = [e for e in tr["exact"] if e["natal"] in TARGET]
    assert planets and all(e["local"].startswith("2026-12-21") for e in tr["exact"])
    for e in planets:
        off = abs(sep(lon(e["transit"], utc(e["utc"])), lon(e["natal"], natal_t)) - ANGLE[e["aspect"]])
        # The Moon moves about 0.5″ a second: 20″ is well under a minute of time.
        assert off < (20 if e["transit"] == "Moon" else 5) / 3600, (e, off * 3600)


def test_transits_active_list_is_within_one_degree_and_skips_the_moon():
    tr = R.transits(A, date(2026, 12, 21), "America/New_York")
    assert all(x["orb"] <= 1 and x["transit"] != "Moon" for x in tr["active"])
    assert tr["moon"]["sign_at_start"] == "Taurus" and tr["moon"]["sign_at_end"] == "Gemini"
    assert {p["name"] for p in tr["positions"]} == set(TARGET)


def test_api_routes():
    body = {"date": "1990-07-15", "time": "09:00", "timezone": "Europe/London", "latitude": 51.5074, "longitude": -0.1278}
    other = {"date": "1992-03-03", "time": None, "timezone": "America/New_York", "latitude": 40.7128, "longitude": -74.006}
    r = client.post("/api/synastry", json={"a": body, "b": other})
    assert r.status_code == 200 and r.json()["aspects"] and r.json()["a"]["time_known"]
    r = client.post("/api/transits", json={"birth": body, "date": "2026-12-21", "timezone": "America/New_York"})
    assert r.status_code == 200 and r.json()["date"] == "2026-12-21"
    assert client.post("/api/transits", json={"birth": body, "date": "2026-12-21", "timezone": "Mars/Base"}).status_code == 422
