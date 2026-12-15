"""Placidus house cusps and local-to-UT times against Astro.com (Astrodienst), read on 15 Dec 2026.

Each row was entered on astro.com (Extended Chart Selection, Natal Chart Wheel, house system Placidus) as an
event chart. Coordinates are Astro.com's own atlas values, as printed on its chart, so atlas differences do not
enter the test. Astro.com prints the Ascendant and Midheaven to the arc-second and the other cusps to the
arc-minute, so those are the tolerances here. "ut" is Astro.com's printed Universal Time.

Murmansk (68°58' N) is past the latitude where Placidus works for that moment; Astro.com falls back to
Porphyry there, as we do.
"""
import re
from datetime import date, time

import pytest

import birth_time as bt
import chart as C

SIGNS = "Ari Tau Gem Can Leo Vir Lib Sco Sag Cap Aqu Pis".split()

# place, zone, local date, local time, Astro.com UT, lat, lon, then Asc, 2, 3, MC, 11, 12
ROWS = [
    ("London", "Europe/London", "1990-07-15", "09:00", "1990-07-15 08:00", "51n30", "0w10",
     "3Vir48'21 24Vir12 20Lib53 25Tau5'55 3Can26 6Leo58"),
    ("New York", "America/New_York", "1985-03-10", "14:30", "1985-03-10 19:30", "40n43", "74w00",
     "10Leo21'16 1Vir19 27Vir0 28Ari57'19 5Gem20 10Can19"),
    ("Los Angeles", "America/Los_Angeles", "1972-11-02", "06:15", "1972-11-02 14:15", "34n03", "118w15",
     "9Sco38'18 8Sag44 10Cap56 14Leo59'3 17Vir34 15Lib52"),
    ("Sydney", "Australia/Sydney", "1995-01-20", "22:45", "1995-01-20 11:45", "33s52", "151e13",
     "25Vir10'12 5Sco13 3Sag49 27Gem6'52 19Can59 17Leo10"),
    ("Mumbai", "Asia/Kolkata", "2001-09-05", "05:20", "2001-09-04 23:50", "18n58", "72e50",
     "26Leo40'51 24Vir32 25Lib13 26Tau47'24 27Gem34 27Can24"),
    ("Tokyo", "Asia/Tokyo", "1968-04-18", "11:10", "1968-04-18 02:10", "35n42", "139e46",
     "1Leo20'22 22Leo59 18Vir41 20Ari3'52 25Tau41 0Can35"),
    ("Reykjavik", "Atlantic/Reykjavik", "1980-06-21", "23:50", "1980-06-21 23:50", "64n09", "21w51",
     "2Cap23'0 16Ari1 22Tau56 7Sag45'13 17Sag1 24Sag32"),
    ("Oslo", "Europe/Oslo", "1963-12-01", "03:30", "1963-12-01 02:30", "59n55", "10e45",
     "17Lib5'38 11Sco15 13Sag42 25Can30'48 1Vir54 28Vir10"),
    ("Buenos Aires", "America/Argentina/Buenos_Aires", "1977-08-08", "17:05", "1977-08-08 20:05", "34s36",
     "58w27", "2Aqu3'21 24Aqu4 20Pis7 21Lib39'10 27Sco1 1Cap29"),
    ("Cape Town", "Africa/Johannesburg", "1999-02-14", "12:00", "1999-02-14 10:00", "33s55", "18e22",
     "5Tau28'9 4Gem21 6Can11 9Aqu54'23 12Pis32 11Ari15"),
    ("Singapore", "Asia/Singapore", "2005-10-30", "19:40", "2005-10-30 11:40", "1n16", "103e51",
     "20Tau35'11 19Gem3 16Can31 15Aqu16'32 16Pis38 19Ari21"),
    ("Anchorage", "America/Anchorage", "1992-05-05", "08:25", "1992-05-05 16:25", "61n13", "149w54",
     "10Can3'7 19Can58 1Leo34 17Aqu41'48 15Pis29 13Tau19"),
    ("Helsinki", "Europe/Helsinki", "1958-09-23", "16:45", "1958-09-23 14:45", "60n10", "24e58",
     "22Cap59'43 17Ari44 22Tau21 9Sag48'35 22Sag39 5Cap10"),
    ("Mexico City", "America/Mexico_City", "1988-12-25", "00:30", "1988-12-25 06:30", "19n24", "99w09",
     "2Lib12'50 1Sco38 1Sag55 2Can8'54 2Leo28 2Vir52"),
    ("Auckland", "Pacific/Auckland", "2010-07-04", "09:15", "2010-07-03 21:15", "36s52", "174e46",
     "8Leo42'9 23Vir28 0Sco22 27Tau34'37 19Gem59 11Can57"),
    ("Cairo", "Africa/Cairo", "1975-03-03", "13:13", "1975-03-03 11:13", "30n03", "31e15",
     "13Can3'26 5Leo23 0Vir16 0Ari7'16 4Tau59 10Gem44"),
    ("Santiago", "America/Santiago", "1983-10-10", "07:07", "1983-10-10 10:07", "33s27", "70w40",
     "14Lib27'41 20Sco8 16Sag5 8Can45'23 2Leo43 2Vir55"),
    ("Edinburgh", "Europe/London", "1949-02-28", "21:20", "1949-02-28 21:20", "55n57", "3w13",
     "16Lib39'47 11Sco38 13Sag55 23Can17'35 29Leo1 26Vir17"),
    ("Honolulu", "Pacific/Honolulu", "2015-08-01", "15:55", "2015-08-02 01:55", "21n18", "157w52",
     "22Sag17'39 23Cap31 27Aqu24 1Lib20'47 1Sco48 28Sco8"),
    ("Murmansk", "Europe/Moscow", "1970-01-15", "10:00", "1970-01-15 07:00", "68n58", "33e05",
     "2Gem4'57 5Gem59 9Gem53 13Sag46'28 9Aqu53 5Ari59"),
]
CUSP_INDEX = [0, 1, 2, 9, 10, 11]  # Asc, 2, 3, MC, 11, 12


def _coord(s: str) -> float:
    deg, hemi, minutes = re.fullmatch(r"(\d+)([nsew])(\d+)", s).groups()
    value = int(deg) + int(minutes) / 60
    return -value if hemi in "sw" else value


def _longitude(s: str) -> tuple[float, bool]:
    deg, sign, minutes, seconds = re.fullmatch(r"(\d+)([A-Z][a-z]{2})(\d+)(?:'(\d+))?", s).groups()
    value = 30 * SIGNS.index(sign) + int(deg) + int(minutes) / 60 + (int(seconds) / 3600 if seconds else 0)
    return value, seconds is not None


@pytest.mark.parametrize("row", ROWS, ids=[r[0] for r in ROWS])
def test_local_time_to_ut_matches_astrocom(row):
    _, zone, day, clock, ut, *_ = row
    moment = bt.resolve(date.fromisoformat(day), time.fromisoformat(clock), zone)
    assert moment.utc.strftime("%Y-%m-%d %H:%M") == ut


@pytest.mark.parametrize("row", ROWS, ids=[r[0] for r in ROWS])
def test_placidus_cusps_match_astrocom(row):
    name, zone, day, clock, _, lat, lon, expected = row
    chart = C.natal_chart(date.fromisoformat(day), time.fromisoformat(clock), zone, _coord(lat), _coord(lon))
    houses = chart["houses"]
    assert houses["used"] == ("porphyry" if name == "Murmansk" else "placidus")
    for index, text in zip(CUSP_INDEX, expected.split()):
        want, has_seconds = _longitude(text)
        got = houses["cusps"][index]["longitude"]
        if not has_seconds:  # Astro.com rounds these cusps to the arc-minute
            got = round(got * 60) / 60
        diff = abs((got - want + 180) % 360 - 180) * 3600
        assert diff <= 1.0, f"{name} cusp {index + 1}: {diff:.1f} arc-seconds off"
