"""The sky at a birth, for the 3D birth sky page: where each chart body stood above or below the horizon.

Conventions are in docs/CALCULATIONS.md ("Birth sky"). Change both together.
"""
import swisseph as swe

import chart as C

PLANET_IDS = dict(C.PLANETS + [C.CHIRON, C.LILITH])


def general_precession(jd: float) -> float:
    """Degrees of precession in ecliptic longitude since J2000 (IAU 2006), to carry the J2000 star catalogue to the date."""
    t = (jd - 2451545.0) / 36525
    return (5028.796195 * t + 1.1054348 * t * t) / 3600


def birth_sky(chart: dict) -> dict:
    """Adds what a flat chart leaves out: ecliptic latitude, distance, and altitude and azimuth at the birthplace.

    Geocentric, like the chart itself, so the sky and the wheel show the same positions. Refraction is left out.
    Azimuth runs from north through east. Without a birth time there is no horizon, so those fields are None.
    """
    jd = chart["moment"]["julian_day_ut"]
    lat, lon = chart["input"]["latitude"], chart["input"]["longitude"]
    C._ensure_ephe()
    bodies = {}
    for b in chart["bodies"]:
        name = b["name"]
        if name in PLANET_IDS:
            xx = C._calc(jd, PLANET_IDS[name])
            # The Moon's far point is a direction, not a body at a distance.
            blat, dist = xx[1], None if name == "Lilith" else xx[2]
        else:  # the nodes and the Part of Fortune lie on the ecliptic by definition
            blat, dist = 0.0, None
        altaz = _horizon(jd, lat, lon, b["longitude"], blat) if chart["time_known"] else None
        bodies[name] = {"latitude": round(blat, 5), "distance_au": round(dist, 6) if dist is not None else None,
                        "altitude": altaz and altaz[0], "azimuth": altaz and altaz[1]}
    eps = swe.calc_ut(jd, swe.ECL_NUT)[0][0]
    armc = swe.houses_ex(jd, lat, lon, b"O")[1][2] if chart["time_known"] else None
    return {"obliquity": round(eps, 6), "sidereal_deg": round(armc, 6) if armc is not None else None,
            "precession_deg": round(general_precession(jd), 6), "bodies": bodies}


def _horizon(jd: float, lat: float, lon: float, blon: float, blat: float) -> tuple[float, float]:
    az_from_south, altitude, _ = swe.azalt(jd, swe.ECL2HOR, (lon, lat, 0), 0, 0, (blon, blat, 1))
    return round(altitude, 4), round((az_from_south + 180) % 360, 4)
