"""The sky over a place: where each planet is above or below the horizon, over the next hours.

Powers the interactive "sky over you" view on the site. Positions only, no interpretation.
Conventions (also in docs/CALCULATIONS.md):
- Tropical ecliptic longitudes of date, as everywhere else on the site.
- Altitude and azimuth are topocentric (seen from the place, which matters for the Moon, up to about 1 degree)
  and geometric: no atmospheric refraction, so a body on the horizon shows 0 degrees.
- Azimuth is a compass bearing: 0 north, 90 east, 180 south, 270 west.
- The Ascendant is the ecliptic degree rising in the east; it does not depend on the house system.
"""
from datetime import datetime, timedelta, timezone

import swisseph as swe

import chart as C

MAX_HOURS = 48
STEP_MINUTES = 20
ECLIPTIC_STEP = 15  # degrees between points of the ecliptic path drawn across the sky


def _horizontal(jd: float, geopos: tuple[float, float, float], lon: float, lat: float = 0.0) -> tuple[float, float]:
    az_south, alt_true, _ = swe.azalt(jd, swe.ECL2HOR, geopos, 0, 10, (lon, lat, 1))
    return round(alt_true, 1), round((az_south + 180) % 360, 1)


def sky_view(latitude: float, longitude: float, start: datetime, hours: int = MAX_HOURS) -> dict:
    if start.tzinfo is None:
        raise ValueError("start must be timezone-aware")
    start = start.astimezone(timezone.utc).replace(second=0, microsecond=0)
    start -= timedelta(minutes=start.minute % STEP_MINUTES)
    hours = max(1, min(MAX_HOURS, hours))
    geopos = (longitude, latitude, 0.0)
    C._ensure_ephe()
    swe.set_topo(longitude, latitude, 0.0)
    frames = []
    for i in range(hours * 60 // STEP_MINUTES + 1):
        t = start + timedelta(minutes=STEP_MINUTES * i)
        jd = C.julian_day(t)
        bodies = []
        for name, body in C.PLANETS:
            xx, retflag = swe.calc_ut(jd, body, C.FLAGS | swe.FLG_TOPOCTR)
            if not retflag & swe.FLG_SWIEPH:
                raise C.EphemerisMissing(f"Swiss Ephemeris files not used for {name}")
            alt, az = _horizontal(jd, geopos, xx[0], xx[1])
            bodies.append([round(xx[0] % 360, 2), alt, az, 1 if xx[3] < 0 else 0])
        _, ascmc = swe.houses_ex(jd, latitude, longitude, b"E")
        ecliptic = []
        for lon in range(0, 360, ECLIPTIC_STEP):
            alt, az = _horizontal(jd, geopos, lon)
            ecliptic.append([alt, az])
        frames.append({"utc": t.isoformat().replace("+00:00", "Z"), "ascendant": round(ascmc[0] % 360, 2),
                       "bodies": bodies, "ecliptic": ecliptic})
    # Compact on purpose (145 frames): each body is [longitude, altitude, azimuth, retrograde 0/1] in the order of
    # `bodies`; each ecliptic point is [altitude, azimuth] for longitudes 0, ECLIPTIC_STEP, 2 * ECLIPTIC_STEP, ...
    return {"latitude": latitude, "longitude": longitude, "step_minutes": STEP_MINUTES,
            "ecliptic_step": ECLIPTIC_STEP, "bodies": [name for name, _ in C.PLANETS], "frames": frames}
