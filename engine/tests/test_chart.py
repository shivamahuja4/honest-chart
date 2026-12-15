from datetime import date, time

import pytest
import swisseph as swe

import chart as C

LONDON = dict(tz_name="Europe/London", lat=51.5074, lon=-0.1278)


def london(**kw):
    args = dict(birth_date=date(1990, 7, 15), birth_time=time(9, 0), **LONDON)
    args.update(kw)
    return C.natal_chart(**args)


def bodies(chart):
    return {b["name"]: b for b in chart["bodies"]}


def test_ephemeris_files_are_used():
    assert C.ephemeris_ready()


def test_tropical_sun_sign_matches_calendar():
    # Tropical Sun signs follow the calendar: 15 July is Cancer, 15 August is Leo.
    assert bodies(london())["Sun"]["sign"] == "Cancer"
    assert bodies(london(birth_date=date(1990, 8, 15)))["Sun"]["sign"] == "Leo"


def test_all_points_present():
    names = set(bodies(london()))
    assert names == {"Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune",
                     "Pluto", "North Node", "South Node", "Chiron", "Lilith", "Part of Fortune"}


def test_south_node_opposes_north_node():
    b = bodies(london())
    assert abs((b["North Node"]["longitude"] - b["South Node"]["longitude"]) % 360 - 180) < 1e-6


def test_true_and_mean_node_differ_slightly():
    t = bodies(london(settings=C.ChartSettings(node="true")))["North Node"]["longitude"]
    m = bodies(london(settings=C.ChartSettings(node="mean")))["North Node"]["longitude"]
    assert 0 < abs((t - m + 180) % 360 - 180) < 2.0  # true node oscillates within about 1.7° of the mean


def test_whole_sign_houses_start_at_the_rising_sign():
    c = london(settings=C.ChartSettings(house_system="whole_sign"))
    asc_sign = c["angles"]["ascendant"]["sign_index"]
    assert c["houses"]["cusps"][0]["sign_index"] == asc_sign
    assert all(cusp["degree"] == 0 for cusp in c["houses"]["cusps"])
    for b in c["bodies"]:
        assert b["house"] == (b["sign_index"] - asc_sign) % 12 + 1


def test_placidus_first_cusp_is_the_ascendant():
    c = london()
    assert c["houses"]["used"] == "placidus"
    assert abs(c["houses"]["cusps"][0]["longitude"] - c["angles"]["ascendant"]["longitude"]) < 1e-6
    assert abs(c["houses"]["cusps"][9]["longitude"] - c["angles"]["midheaven"]["longitude"]) < 1e-6


def test_polar_latitude_falls_back_and_says_so():
    c = C.natal_chart(date(1990, 1, 15), time(12, 0), "Europe/Oslo", 78.22, 15.65)  # Longyearbyen
    assert c["houses"]["requested"] == "placidus"
    assert c["houses"]["used"] == "porphyry"
    assert "78.22" in c["houses"]["fallback_reason"]


def test_house_of_handles_wraparound():
    cusps = [350, 20, 50, 80, 110, 140, 170, 200, 230, 260, 290, 320]
    assert C.house_of(355, cusps) == 1
    assert C.house_of(5, cusps) == 1
    assert C.house_of(20, cusps) == 2
    assert C.house_of(349.9, cusps) == 12


def test_part_of_fortune_day_and_night_formulas():
    day = london()  # 09:00 in July, Sun above the horizon
    b = bodies(day)
    asc = day["angles"]["ascendant"]["longitude"]
    assert b["Part of Fortune"]["formula"] == "day"
    assert abs(b["Part of Fortune"]["longitude"] - (asc + b["Moon"]["longitude"] - b["Sun"]["longitude"]) % 360) < 1e-4
    night = london(birth_time=time(23, 0))
    b = bodies(night)
    asc = night["angles"]["ascendant"]["longitude"]
    assert b["Part of Fortune"]["formula"] == "night"
    assert abs(b["Part of Fortune"]["longitude"] - (asc + b["Sun"]["longitude"] - b["Moon"]["longitude"]) % 360) < 1e-4


def test_aspect_orbs():
    for a in london()["aspects"]:
        limit = C.LUMINARY_ORB if {a["a"], a["b"]} & {"Sun", "Moon"} else C.DEFAULT_ORB
        assert a["orb"] <= limit


def test_aspect_applying():
    # Saturn at 98°, so the Sun's exact square is at 8°. A forward-moving Sun at 6° applies; at 10° it separates.
    pts = {"Sun": {"lon": 6.0, "speed": 1.0}, "Saturn": {"lon": 98.0, "speed": 0.0}}
    (a,) = C.find_aspects(pts)
    assert a["aspect"] == "square" and a["applying"]
    pts["Sun"]["lon"] = 10.0
    (a,) = C.find_aspects(pts)
    assert not a["applying"]


def test_unknown_birth_time():
    c = london(birth_time=None)
    assert c["time_known"] is False
    assert c["angles"] is None and c["houses"] is None
    assert "Part of Fortune" not in bodies(c)
    assert all("house" not in b for b in c["bodies"])
    assert c["moon_range"] is not None
    assert all(a["a"] != "Ascendant" and a["b"] != "Ascendant" for a in c["aspects"])


def test_unknown_time_moon_sign_change_is_reported():
    # Find a day on which the Moon changes sign in London local time and check the flag.
    for day in range(1, 10):
        c = london(birth_date=date(1990, 7, day), birth_time=None)
        if c["moon_range"]["sign_changes"]:
            bt3 = C.big_three(c)
            assert bt3["moon"] is None and len(bt3["moon_options"]) == 2
            return
    pytest.fail("No Moon sign change found in 9 days")


def test_big_three():
    assert C.big_three(london()) == {"sun": "Cancer", "moon": "Aries", "moon_options": None, "rising": "Virgo"}


def test_dst_shifts_the_ascendant_by_an_hour():
    # 01:30 EST and 03:30 EDT on 1 Apr 1990 are one real hour apart.
    ny = dict(tz_name="America/New_York", lat=40.7128, lon=-74.0060)
    a = C.natal_chart(date(1990, 4, 1), time(1, 30), **ny)
    b = C.natal_chart(date(1990, 4, 1), time(3, 30), **ny)
    moon_move = (bodies(b)["Moon"]["longitude"] - bodies(a)["Moon"]["longitude"]) % 360
    assert 0.4 < moon_move < 0.7


def test_sign_of_display():
    s = C.sign_of(359.9999)
    assert s["sign"] == "Pisces"
    assert C.sign_of(30)["sign"] == "Taurus"
