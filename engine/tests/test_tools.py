"""Tools (engine/tools.py and their API routes), checked against NASA JPL DE421 through Skyfield."""
import os
from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient

import chart as C
import tools
from main import app

skyfield_data = pytest.importorskip("skyfield_data")
from skyfield import almanac as sf_almanac  # noqa: E402
from skyfield.api import load  # noqa: E402
from skyfield.framelib import ecliptic_frame  # noqa: E402

TS = load.timescale(builtin=True)
EPH = load(next(os.path.join(r, f) for r, _, fs in os.walk(os.path.dirname(skyfield_data.__file__))
                for f in fs if f == "de421.bsp"))
EARTH = EPH["earth"]
NY = "America/New_York"
client = TestClient(app)


def utc(s: str) -> datetime:
    return datetime.fromisoformat(s).astimezone(timezone.utc)


def lon(target: str, when: datetime) -> float:
    return EARTH.at(TS.from_datetime(when)).observe(EPH[target]).apparent().frame_latlon(ecliptic_frame)[1].degrees % 360


def test_moon_calendar_phases_match_de421_for_all_36_months():
    t, y = sf_almanac.find_discrete(TS.utc(2026, 1, 1, 5), TS.utc(2029, 1, 1, 5), sf_almanac.moon_phases(EPH))
    names = {0: "new moon", 1: "first quarter", 2: "full moon", 3: "last quarter"}
    theirs = [(ti.utc_datetime(), names[yi]) for ti, yi in zip(t, y)]
    ours = [p for year in (2026, 2027, 2028) for m in range(1, 13) for p in tools.moon_calendar(year, m, NY)["phases"]]
    assert len(ours) == len(theirs)
    worst = 0.0
    for o, (when, phase) in zip(ours, theirs):
        assert o["phase"] == phase
        worst = max(worst, abs((utc(o["utc"]) - when).total_seconds()))
    assert worst < 10, worst


def test_moon_calendar_days_light_and_sign_match_de421():
    cal = tools.moon_calendar(2027, 3, NY)
    assert [d["date"] for d in cal["days"]] == [f"2027-03-{k:02d}" for k in range(1, 32)]
    for d in cal["days"]:
        noon = datetime.fromisoformat(f"{d['date']}T12:00").replace(tzinfo=ZoneInfo(NY))
        frac = EARTH.at(TS.from_datetime(noon)).observe(EPH["moon"]).apparent().fraction_illuminated(EPH["sun"]) * 100
        # Our light figure comes from the Sun-Moon elongation, which ignores the Moon's latitude: within 1 point.
        assert abs(frac - d["illumination_pct"]) < 1.0, (d["date"], frac, d["illumination_pct"])
        assert C.SIGNS[int(lon("moon", noon) // 30)] == d["sign_at_noon"]


def test_moon_calendar_ingress_times_cross_the_boundary_in_de421():
    for d in tools.moon_calendar(2027, 7, NY)["days"]:
        if not d["ingress"]:
            continue
        when = utc(d["ingress"]["utc"])
        boundary = C.SIGNS.index(d["ingress"]["sign"]) * 30
        before = (lon("moon", when - timedelta(minutes=2)) - boundary + 180) % 360 - 180
        after = (lon("moon", when + timedelta(minutes=2)) - boundary + 180) % 360 - 180
        assert before < 0 < after, d


def test_sun_sign_cusp_day_gives_the_exact_change():
    # The December 2026 solstice: DE421 puts it at 2026-12-21 20:50 UTC.
    t, y = sf_almanac.find_discrete(TS.utc(2026, 12, 20), TS.utc(2026, 12, 23), sf_almanac.seasons(EPH))
    solstice = t[0].utc_datetime()
    r = tools.sun_sign(date(2026, 12, 21), None, NY)
    assert not r["certain"] and r["sign_change"]["from"] == "Sagittarius" and r["sign_change"]["to"] == "Capricorn"
    assert abs((utc(r["sign_change"]["utc"]) - solstice).total_seconds()) < 60
    assert tools.sun_sign(date(2026, 12, 21), time(9, 0), NY)["sign"] == "Sagittarius"
    assert tools.sun_sign(date(2026, 12, 21), time(18, 0), NY)["sign"] == "Capricorn"
    plain = tools.sun_sign(date(1990, 7, 15), None, "Europe/London")
    assert plain["certain"] and plain["sign"] == "Cancer" and plain["sign_change"] is None


def test_saturn_return_passes_put_saturn_back_on_its_natal_degree_in_de421():
    chart = C.natal_chart(date(1990, 7, 15), time(9, 0), "Europe/London", 51.5074, -0.1278)
    natal = lon("saturn barycenter", utc(chart["moment"]["utc"]))
    first = tools.saturn_returns(chart)["returns"][0]
    assert first["number"] == 1 and first["passes"]
    for p in first["passes"]:
        diff = (lon("saturn barycenter", utc(p["utc"])) - natal + 180) % 360 - 180
        assert abs(diff) < 2 / 3600, diff  # within 2 arcseconds
        assert 28 < p["age_years"] < 31


def test_api_routes():
    body = {"date": "1990-07-15", "time": "09:00", "timezone": "Europe/London", "latitude": 51.5074, "longitude": -0.1278}
    r = client.post("/api/saturn-return", json=body)
    assert r.status_code == 200 and r.json()["natal_saturn"]["sign"] == "Capricorn"
    r = client.post("/api/sun-sign", json={"date": "2026-12-21", "timezone": NY})
    assert r.status_code == 200 and r.json()["sign_change"]["to"] == "Capricorn"
    assert client.post("/api/sun-sign", json={"date": "1700-01-01", "timezone": NY}).status_code == 422
    r = client.get("/api/moon-calendar?year=2027&month=1")
    assert r.status_code == 200 and len(r.json()["days"]) == 31 and "immutable" in r.headers["cache-control"]
    assert client.get("/api/moon-calendar?year=2031&month=1").status_code == 422


# Chinese New Year dates as published by the Hong Kong Observatory and the Purple Mountain Observatory.
# 1985 and 2034 test the rule that a month without a principal term is not month 1; 2033 is the famous
# leap-month year.
CNY = {1900: "1900-01-31", 1950: "1950-02-17", 1970: "1970-02-06", 1985: "1985-02-20", 1990: "1990-01-27",
       2000: "2000-02-05", 2020: "2020-01-25", 2021: "2021-02-12", 2023: "2023-01-22", 2024: "2024-02-10",
       2025: "2025-01-29", 2026: "2026-02-17", 2027: "2027-02-06", 2028: "2028-01-26", 2033: "2033-01-31",
       2034: "2034-02-19"}


@pytest.mark.parametrize("year", sorted(CNY))
def test_chinese_new_year_matches_published_dates(year):
    assert tools.chinese_new_year(year).isoformat() == CNY[year]


def test_chinese_sign_uses_the_new_year_not_january():
    assert tools.chinese_sign(date(2027, 2, 5))["animal"] == "Horse"  # the day before New Year 2027
    goat = tools.chinese_sign(date(2027, 2, 6))
    assert (goat["animal"], goat["element"], goat["yin_yang"]) == ("Goat", "Fire", "yin")
    assert tools.chinese_sign(date(1990, 7, 15))["animal"] == "Horse"
    years = {y["year"]: y for y in tools.chinese_years(2024, 2028)}
    assert years[2024]["animal"] == "Dragon" and years[2024]["element"] == "Wood"
    assert years[2026]["ends"] == "2027-02-05"
    r = client.post("/api/chinese-zodiac", json={"date": "2027-02-06"})
    assert r.status_code == 200 and r.json()["animal"] == "Goat"
