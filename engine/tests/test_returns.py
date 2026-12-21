"""Solar return, the birth Moon phase and the composite chart, checked against NASA JPL DE421 through Skyfield;
and the weekly/monthly facts and checker."""
import os
from datetime import date, datetime, time, timedelta

import pytest
from fastapi.testclient import TestClient

import chart as C
import horoscope_check as H
import relations as R
import sky
import tools
from main import app

skyfield_data = pytest.importorskip("skyfield_data")
from skyfield.api import load  # noqa: E402
from skyfield.framelib import ecliptic_frame  # noqa: E402

TS = load.timescale(builtin=True)
EPH = load(next(os.path.join(r, f) for r, _, fs in os.walk(os.path.dirname(skyfield_data.__file__))
                for f in fs if f == "de421.bsp"))
EARTH = EPH["earth"]
client = TestClient(app)

A = C.natal_chart(date(1990, 7, 15), time(9, 0), "Europe/London", 51.5074, -0.1278)
B = C.natal_chart(date(1992, 3, 3), time(18, 45), "America/New_York", 40.7128, -74.006)


def lon(target: str, when: datetime) -> float:
    return EARTH.at(TS.from_datetime(when)).observe(EPH[target]).apparent().frame_latlon(ecliptic_frame)[1].degrees % 360


def sep(x: float, y: float) -> float:
    d = abs(x - y) % 360
    return 360 - d if d > 180 else d


def test_solar_return_sun_is_back_on_the_natal_degree_in_de421():
    natal_sun = lon("sun", datetime.fromisoformat(A["moment"]["utc"]))
    for year in (2026, 2027, 2028):
        sr = tools.solar_return(A, year, "Europe/London", 51.5074, -0.1278, C.ChartSettings())
        when = datetime.fromisoformat(sr["moment"]["utc"])
        assert when.year == year and abs((when.date() - date(year, 7, 15)).days) <= 1
        assert sep(lon("sun", when), natal_sun) * 3600 < 2  # arc-seconds


def test_birth_moon_phase_matches_de421_illumination():
    when = datetime.fromisoformat(A["moment"]["utc"])
    e = (lon("moon", when) - lon("sun", when)) % 360
    m = tools.birth_moon(A)
    assert abs(m["elongation"] - e) < 0.01
    frac = EARTH.at(TS.from_datetime(when)).observe(EPH["moon"]).apparent().fraction_illuminated(EPH["sun"]) * 100
    assert abs(m["illumination_pct"] - frac) < 1.0
    prev_new = datetime.fromisoformat(m["previous_new_moon"]["utc"])
    assert prev_new < when < datetime.fromisoformat(m["next_new_moon"]["utc"])
    assert sep(lon("moon", prev_new), lon("sun", prev_new)) * 3600 < 10


def test_composite_points_are_midpoints_of_de421_positions():
    ta, tb = datetime.fromisoformat(A["moment"]["utc"]), datetime.fromisoformat(B["moment"]["utc"])
    c = R.composite(A, B)
    pts = {p["name"]: p for p in c["points"]}
    for name, target in (("Sun", "sun"), ("Venus", "venus"), ("Mars", "mars barycenter")):
        x, y = lon(target, ta), lon(target, tb)
        mid = R._midpoint(x, y)
        assert sep(pts[name]["longitude"], mid) * 3600 < 5
        assert sep(mid, x) <= 90.0001 and abs(sep(mid, x) - sep(mid, y)) < 1e-6
    assert "Ascendant" in pts
    assert all(a["orb"] <= (8 if {a["a"], a["b"]} & {"Sun", "Moon"} else 6) for a in c["aspects"])


def test_midpoint_takes_the_shorter_arc():
    assert R._midpoint(350, 10) == 0
    assert R._midpoint(10, 350) == 0
    assert R._midpoint(100, 200) == 150


def test_period_facts_cover_the_week_without_moon_events():
    p = sky.period_sign_facts(date(2027, 1, 4), 7, "America/New_York")
    aries = p["signs"]["Aries"]
    assert p["end"] == "2027-01-10"
    assert all(e["body"] != "Moon" for e in aries["ingresses"])
    assert all("Moon" not in (a["a"], a["b"]) for a in aries["aspects"])
    days = {sky.daily_sky(date(2027, 1, 4) + timedelta(days=i), "America/New_York")["date"] for i in range(7)}
    assert all(x["local"][:10] in days for x in aries["ingresses"] + aries["aspects"] + aries["lunar_phases"])


def test_period_checker_accepts_true_and_rejects_invented_events():
    start = date(2027, 1, 4)
    facts = sky.period_sign_facts(start, 7, "America/New_York")["signs"]["Aries"]
    true = "This week has a turning point." + (f" {facts['lunar_phases'][0]['phase'].capitalize()} lights it up." if facts["lunar_phases"] else "")
    doc = {"kind": "weekly", "start": "2027-01-04", "signs": {"Aries": {"text": true, "love": "Say the kind thing."}}}
    assert H.check_file(doc) == {}
    bad = {"kind": "weekly", "start": "2027-01-04", "signs": {"Aries": {"text": "Pluto turns direct at 9:15 AM.", "love": "x"}}}
    problems = H.check_file(bad)["Aries"]
    assert any("Pluto turns direct" in p for p in problems) and any("clock time" in p for p in problems)
    assert "missing love" in H.check_file({"kind": "weekly", "start": "2027-01-04", "signs": {"Aries": {"text": "ok"}}})["Aries"]
    assert H.period_days({"kind": "monthly", "month": "2028-02"}) == (date(2028, 2, 1), 29)
    with pytest.raises(ValueError):
        H.period_days({"kind": "weekly", "start": "2027-01-05"})


def test_api_routes():
    birth = {"date": "1990-07-15", "time": "09:00", "timezone": "Europe/London", "latitude": 51.5074, "longitude": -0.1278}
    other = {"date": "1992-03-03", "time": "18:45", "timezone": "America/New_York", "latitude": 40.7128, "longitude": -74.006}
    r = client.post("/api/solar-return", json={"birth": birth, "year": 2027})
    assert r.status_code == 200 and r.json()["moment"]["local"].startswith("2027-07-1")
    r = client.post("/api/solar-return", json={"birth": birth, "year": 2027, "timezone": "Asia/Kolkata", "latitude": 19.07, "longitude": 72.88})
    assert r.status_code == 200 and r.json()["chart"]["input"]["timezone"] == "Asia/Kolkata"
    assert client.post("/api/solar-return", json={"birth": birth, "year": 1980}).status_code == 422
    assert client.post("/api/solar-return", json={"birth": birth, "year": 2027, "timezone": "Asia/Kolkata"}).status_code == 422
    assert client.post("/api/birth-moon", json=birth).json()["phase"]
    r = client.post("/api/composite", json={"a": birth, "b": other})
    assert r.status_code == 200 and len(r.json()["points"]) >= 12
    r = client.get("/api/sky/signs/period?start=2027-01-01&days=31")
    assert r.status_code == 200 and set(r.json()["signs"]) == set(C.SIGNS)
    assert client.get("/api/sky/signs/period?start=2027-01-01&days=40").status_code == 422
