"""Sky view (engine/skyview.py): altitude and azimuth checked against NASA JPL DE421 through Skyfield."""
import os
from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient

import chart as C
import skyview
from main import app

skyfield_data = pytest.importorskip("skyfield_data")
from skyfield.api import load, wgs84  # noqa: E402
from skyfield.framelib import ecliptic_frame  # noqa: E402

TS = load.timescale(builtin=True)
EPH = load(next(os.path.join(r, f) for r, _, fs in os.walk(os.path.dirname(skyfield_data.__file__))
                for f in fs if f == "de421.bsp"))
TARGETS = {"Sun": "sun", "Moon": "moon", "Mercury": "mercury", "Venus": "venus", "Mars": "mars barycenter",
           "Jupiter": "jupiter barycenter", "Saturn": "saturn barycenter"}
PLACES = [(40.7128, -74.0060), (28.6139, 77.2090), (-33.8688, 151.2093), (64.1466, -21.9426)]


@pytest.mark.parametrize("lat,lon", PLACES)
def test_altitude_and_azimuth_match_de421(lat, lon):
    start = datetime(2027, 3, 14, 18, 0, tzinfo=timezone.utc)
    view = skyview.sky_view(lat, lon, start, hours=24)
    observer = EPH["earth"] + wgs84.latlon(lat, lon)
    worst = 0.0
    for frame in view["frames"][::9]:
        t = TS.from_datetime(datetime.fromisoformat(frame["utc"].replace("Z", "+00:00")))
        for name, (blon, alt, az, _) in zip(view["bodies"], frame["bodies"]):
            if name not in TARGETS:
                continue
            app_pos = observer.at(t).observe(EPH[TARGETS[name]]).apparent()
            their_alt, their_az, _ = app_pos.altaz()
            d_alt = abs(alt - their_alt.degrees)
            d_az = abs((az - their_az.degrees + 180) % 360 - 180) * max(0.0, 1 - abs(their_alt.degrees) / 90)
            worst = max(worst, d_alt, d_az)
            their_lon = app_pos.frame_latlon(ecliptic_frame)[1].degrees % 360
            assert abs((blon - their_lon + 180) % 360 - 180) < 0.05, (name, frame["utc"])
    assert worst < 0.1, worst  # tenths of a degree, the precision the view rounds to


def test_frames_cover_48_hours_in_20_minute_steps():
    view = skyview.sky_view(51.5, -0.12, datetime(2026, 12, 21, 9, 7, tzinfo=timezone.utc))
    assert view["frames"][0]["utc"] == "2026-12-21T09:00:00Z"
    assert view["frames"][-1]["utc"] == "2026-12-23T09:00:00Z"
    assert len(view["frames"]) == 48 * 3 + 1
    assert len(view["frames"][0]["ecliptic"]) == 360 // view["ecliptic_step"]


def test_ascendant_is_on_the_eastern_horizon():
    view = skyview.sky_view(40.7128, -74.0060, datetime(2026, 12, 21, 20, 0, tzinfo=timezone.utc), hours=1)
    frame = view["frames"][0]
    asc = frame["ascendant"]
    # The ecliptic point at the Ascendant is rising: altitude near 0, azimuth in the east.
    alt, az = skyview._horizontal(C.julian_day(datetime(2026, 12, 21, 20, 0, tzinfo=timezone.utc)),
                                  (-74.0060, 40.7128, 0.0), asc)
    assert abs(alt) < 0.05 and 0 < az < 180


def test_api_takes_place_in_body_and_refuses_bad_input():
    client = TestClient(app)
    r = client.post("/api/sky-view", json={"latitude": 40.7, "longitude": -74.0, "start": "2026-12-21T20:00:00Z", "hours": 2})
    assert r.status_code == 200 and len(r.json()["frames"]) == 7
    assert client.post("/api/sky-view", json={"latitude": 95, "longitude": 0}).status_code == 422
    assert client.post("/api/sky-view", json={"latitude": 10, "longitude": 0, "hours": 49}).status_code == 422
