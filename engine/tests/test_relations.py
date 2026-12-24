"""Synastry and personal transits (engine/relations.py), checked against NASA JPL DE421 through Skyfield."""
import os
from datetime import date, datetime, time, timedelta, timezone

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


def test_transits_leave_out_the_natal_moon_without_a_birth_time():
    # Born on an unknown hour, B's Moon could be anywhere along about 13°: no exact time to it can be true.
    days = [R.transits(B, date(2026, 12, 21) + timedelta(days=k), "America/New_York") for k in range(5)]
    assert all(x["natal"] != "Moon" for d in days for x in d["exact"] + d["active"])
    timed = [R.transits(B_TIMED, date(2026, 12, 21) + timedelta(days=k), "America/New_York") for k in range(5)]
    assert any(x["natal"] == "Moon" for d in timed for x in d["exact"])


AHEAD = R.month_ahead(A, date(2026, 12, 25), 30, "America/New_York")


def test_month_ahead_moments_hold_in_de421():
    natal_t = utc(A["moment"]["utc"])
    planets = [e for e in AHEAD["exact"] if e["natal"] in TARGET]
    assert len(planets) > 10 and all(e["transit"] != "Moon" for e in AHEAD["exact"])
    assert all("2026-12-25" <= e["local"][:10] <= "2027-01-23" for k in ("exact", "houses", "moons") for e in AHEAD[k])
    for e in planets:
        off = abs(sep(lon(e["transit"], utc(e["utc"])), lon(e["natal"], natal_t)) - ANGLE[e["aspect"]])
        assert off < 5 / 3600, (e, off * 3600)


def test_month_ahead_misses_nothing_de421_finds():
    """Count the aspects from DE421 alone, sampled every three hours, and expect the same list."""
    natal_t, t0 = utc(A["moment"]["utc"]), datetime(2026, 12, 25, 5, tzinfo=timezone.utc)
    natal = {n: lon(n, natal_t) for n in TARGET}
    found = []
    for t in (n for n in TARGET if n != "Moon"):
        track = [lon(t, t0 + timedelta(hours=3 * k)) for k in range(241)]
        for n, at in natal.items():
            for aspect, angle in C.ASPECTS:
                for target in {angle, -angle % 360}:
                    d = [(x - at - target + 180) % 360 - 180 for x in track]
                    found += [(t, n, aspect) for a, b in zip(d, d[1:]) if (a < 0) != (b < 0) and abs(a) < 90]
    assert sorted(found) == sorted((e["transit"], e["natal"], e["aspect"]) for e in AHEAD["exact"] if e["natal"] in TARGET)


def test_month_ahead_agrees_with_the_daily_transits():
    daily = [e for k in range(30) for e in R.transits(A, date(2026, 12, 25) + timedelta(days=k), "America/New_York")["exact"]
             if e["transit"] != "Moon"]
    key = lambda e: (e["transit"], e["natal"], e["aspect"], utc(e["utc"]))  # noqa: E731
    a, b = sorted(map(key, daily)), sorted(map(key, AHEAD["exact"]))
    assert [x[:3] for x in a] == [x[:3] for x in b]
    assert all(abs((x[3] - y[3]).total_seconds()) <= 2 for x, y in zip(a, b))


def test_month_ahead_houses_and_moons_in_de421():
    cusps = [c["longitude"] for c in A["houses"]["cusps"]]
    assert AHEAD["houses"]
    for h in AHEAD["houses"]:
        before, after = (C.house_of(lon(h["transit"], utc(h["utc"]) + timedelta(minutes=m)), cusps) for m in (-30, 30))
        assert after == h["house"] and before != after, h
    assert [m["phase"] for m in AHEAD["moons"]] == ["new moon", "full moon"]
    for m in AHEAD["moons"]:
        t = utc(m["utc"])
        assert abs(sep(lon("Moon", t), lon("Sun", t)) - (180 if m["phase"] == "full moon" else 0)) < 20 / 3600
        assert m["house"] == C.house_of(lon("Moon", t), cusps)


def test_month_ahead_houses_step_back_when_retrograde():
    # A year includes retrogrades crossing a cusp backwards; the direction must match DE421 there too.
    long = R.month_ahead(A, date(2027, 1, 1), 365, "UTC")
    cusps = [c["longitude"] for c in A["houses"]["cusps"]]
    back = [h for h in long["houses"] if h["retrograde"]]
    assert back
    for h in back:
        assert C.house_of(lon(h["transit"], utc(h["utc"]) + timedelta(hours=6)), cusps) == h["house"], h


def test_month_ahead_without_a_birth_time():
    m = R.month_ahead(B, date(2026, 12, 25), 30, "America/New_York")
    assert m["houses"] == [] and all(x["house"] is None for x in m["moons"]) and m["exact"]
    assert not {e["natal"] for e in m["exact"]} & {"Moon", "Ascendant", "Midheaven"}


def test_api_routes():
    body = {"date": "1990-07-15", "time": "09:00", "timezone": "Europe/London", "latitude": 51.5074, "longitude": -0.1278}
    other = {"date": "1992-03-03", "time": None, "timezone": "America/New_York", "latitude": 40.7128, "longitude": -74.006}
    r = client.post("/api/synastry", json={"a": body, "b": other})
    assert r.status_code == 200 and r.json()["aspects"] and r.json()["a"]["time_known"]
    r = client.post("/api/transits", json={"birth": body, "date": "2026-12-21", "timezone": "America/New_York"})
    assert r.status_code == 200 and r.json()["date"] == "2026-12-21"
    assert client.post("/api/transits", json={"birth": body, "date": "2026-12-21", "timezone": "Mars/Base"}).status_code == 422
    same_day = {"birth": body, "date": "2026-12-21", "timezone": "America/New_York"}
    mine = client.post("/api/my-chart", json=same_day)
    assert mine.status_code == 200 and set(mine.json()) == {"natal", "today", "ahead"}
    assert mine.json()["today"]["exact"] == r.json()["exact"]
    assert (mine.json()["ahead"]["start"], mine.json()["ahead"]["end"]) == ("2026-12-22", "2027-01-20")
    assert client.post("/api/my-chart", json={**same_day, "timezone": "Mars/Base"}).status_code == 422
