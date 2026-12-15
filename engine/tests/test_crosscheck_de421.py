"""Independent cross-check against NASA JPL's DE421 ephemeris through Skyfield.

DE421 ships inside the skyfield-data package, so nothing is downloaded at test time. Neither library
shares code with the Swiss Ephemeris, so agreement here is evidence the engine's planets and angles are right.
Tropical apparent geocentric longitudes, true ecliptic and equinox of date.
"""
import math
import os
import random

import pytest
import swisseph as swe

skyfield_data = pytest.importorskip("skyfield_data")
from skyfield.api import load  # noqa: E402
from skyfield.framelib import ecliptic_frame  # noqa: E402
from skyfield.nutationlib import iau2000b, mean_obliquity  # noqa: E402

import chart as C  # noqa: E402

TS = load.timescale(builtin=True)
EPH = load(next(os.path.join(r, f) for r, _, fs in os.walk(os.path.dirname(skyfield_data.__file__))
                for f in fs if f == "de421.bsp"))
EARTH = EPH["earth"]
TARGETS = {"Sun": "sun", "Moon": "moon", "Mercury": "mercury", "Venus": "venus", "Mars": "mars barycenter",
           "Jupiter": "jupiter barycenter", "Saturn": "saturn barycenter", "Uranus": "uranus barycenter",
           "Neptune": "neptune barycenter", "Pluto": "pluto barycenter"}
IDS = dict(C.PLANETS)
# Observed worst cases on 15 Dec 2026 (docs/CALCULATIONS.md): Moon 1.5", other planets under 0.3".
# The Moon differs most because the two libraries use slightly different Delta T values.
TOLERANCE_ARCSEC = 1.0
MOON_TOLERANCE_ARCSEC = 3.0


def wrap(x):
    return (x + 180) % 360 - 180


def samples(n=150, seed=7):
    rng = random.Random(seed)
    for _ in range(n):
        yield (TS.utc(rng.randint(1901, 2049), rng.randint(1, 12), rng.randint(1, 28), rng.randint(0, 23),
                      rng.randint(0, 59)), rng.uniform(-60, 65), rng.uniform(-180, 180))


def test_planet_longitudes_match_de421():
    worst = {}
    for t, _, _ in samples():
        for name, target in TARGETS.items():
            theirs = EARTH.at(t).observe(EPH[target]).apparent().frame_latlon(ecliptic_frame)[1].degrees
            ours = C._calc(t.ut1, IDS[name])[0]
            worst[name] = max(worst.get(name, 0), abs(wrap(theirs - ours)) * 3600)
    assert worst.pop("Moon") < MOON_TOLERANCE_ARCSEC
    assert max(worst.values()) < TOLERANCE_ARCSEC, worst


def test_ascendant_and_midheaven_match_sidereal_time():
    worst_asc = worst_mc = 0.0
    for t, lat, lon in samples(seed=11):
        theta = math.radians((t.gast * 15 + lon) % 360)
        eps = math.radians(mean_obliquity(t.tt) / 3600 + iau2000b(t.tt)[1] / 1e7 / 3600)
        asc = math.degrees(math.atan2(math.cos(theta), -(math.sin(theta) * math.cos(eps)
                                                          + math.tan(math.radians(lat)) * math.sin(eps)))) % 360
        mc = math.degrees(math.atan2(math.sin(theta), math.cos(theta) * math.cos(eps))) % 360
        _, ours_asc, ours_mc, _, _ = C.compute_houses(t.ut1, lat, lon, "placidus")
        worst_asc = max(worst_asc, abs(wrap(asc - ours_asc)) * 3600)
        worst_mc = max(worst_mc, abs(wrap(mc - ours_mc)) * 3600)
    assert worst_asc < TOLERANCE_ARCSEC and worst_mc < TOLERANCE_ARCSEC, (worst_asc, worst_mc)
