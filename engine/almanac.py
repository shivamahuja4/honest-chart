"""The almanac for 2026 to 2028: the facts behind the evergreen pages.

For the fixed window 1 Jan 2026 to 1 Jan 2029 (UTC) this lists, to the second:
- every sign period of the Sun, Moon and planets (including retrograde re-entries),
- every retrograde period of Mercury to Pluto (station retrograde to station direct),
- every new and full Moon,
- every solar and lunar eclipse, with its type.

The window is fixed on purpose: every page built from it is finite (CLAUDE.md, cost guards).
Conventions and evidence: docs/CALCULATIONS.md ("Almanac").
"""
from datetime import datetime, timezone
from functools import lru_cache

import swisseph as swe

import chart as C
from sky import _bisect, _jd_to_utc, _wrap

START = datetime(2026, 1, 1, tzinfo=timezone.utc)
END = datetime(2029, 1, 1, tzinfo=timezone.utc)
YEARS = (2026, 2027, 2028)

# Sampling steps in days. Each is short enough that a body cannot cross two sign boundaries, or turn twice,
# inside one step: the Moon moves at most about 15.4° a day, Mercury about 2.2°, and stations are weeks apart.
STEPS = {"Moon": 0.25, "Sun": 1.0, "Mercury": 0.5, "Venus": 1.0, "Mars": 1.0}
SLOW_STEP = 2.0
STATION_BODIES = ["Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"]

SOLAR_TYPES = [(swe.ECL_TOTAL, "total"), (swe.ECL_ANNULAR, "annular"), (swe.ECL_ANNULAR_TOTAL, "hybrid"),
               (swe.ECL_PARTIAL, "partial")]
LUNAR_TYPES = [(swe.ECL_TOTAL, "total"), (swe.ECL_PARTIAL, "partial"), (swe.ECL_PENUMBRAL, "penumbral")]


def _jd(dt: datetime) -> float:
    return swe.julday(dt.year, dt.month, dt.day, dt.hour + dt.minute / 60 + dt.second / 3600)


def _lon(jd: float, body: int) -> float:
    return C._calc(jd, body)[0] % 360


def _speed(jd: float, body: int) -> float:
    return C._calc(jd, body)[3]


def _utc(jd: float) -> str:
    return _jd_to_utc(jd).isoformat()


def _grid(jd0: float, jd1: float, step: float):
    n = int((jd1 - jd0) / step) + 1
    return [min(jd0 + k * step, jd1) for k in range(n + 1)]


def _sign_index(jd: float, body: int) -> int:
    return int(_lon(jd, body) // 30)


def sign_periods(name: str, body: int, jd0: float, jd1: float) -> list[dict]:
    """Consecutive spans of one body in one sign. The first starts before the window, the last ends after it."""
    step = STEPS.get(name, SLOW_STEP)
    changes = []
    grid = _grid(jd0, jd1, step)
    for a, b in zip(grid, grid[1:]):
        sa, sb = _sign_index(a, body), _sign_index(b, body)
        if sa != sb:
            # The boundary crossed is the one between the two signs (forward or retrograde).
            boundary = (sb * 30.0) if (sb - sa) % 12 == 1 else (sa * 30.0)
            f = lambda t, x=boundary: _wrap(_lon(t, body) - x)  # noqa: E731
            changes.append(_bisect(f, a, b, f(a)))
    out = []
    edges = [None, *changes, None]
    for start, end in zip(edges, edges[1:]):
        probe = (start if start is not None else jd0) + 1 / 1440
        sign = C.SIGNS[_sign_index(probe, body)]
        out.append({
            "body": name,
            "sign": sign,
            "start": _utc(start) if start is not None else None,  # None: began before the window
            "end": _utc(end) if end is not None else None,  # None: continues after the window
            "retrograde_entry": start is not None and _speed(start, body) < 0,
        })
    return out


def retrograde_periods(name: str, body: int, jd0: float, jd1: float) -> list[dict]:
    step = STEPS.get(name, SLOW_STEP)
    turns = []
    grid = _grid(jd0, jd1, step)
    for a, b in zip(grid, grid[1:]):
        va, vb = _speed(a, body), _speed(b, body)
        if (va < 0) != (vb < 0):
            jd = _bisect(lambda t: _speed(t, body), a, b, va)
            turns.append((jd, "retrograde" if va > 0 else "direct"))
    periods = []
    current = None
    if _speed(jd0, body) < 0:
        current = {"body": name, "station_retrograde": None, "sign_at_retrograde": None}
    for jd, kind in turns:
        if kind == "retrograde":
            current = {"body": name, "station_retrograde": _utc(jd), "sign_at_retrograde": C.SIGNS[_sign_index(jd, body)],
                       "degree_at_retrograde": round(_lon(jd, body) % 30, 2)}
        elif current is not None:
            current.update(station_direct=_utc(jd), sign_at_direct=C.SIGNS[_sign_index(jd, body)],
                           degree_at_direct=round(_lon(jd, body) % 30, 2))
            periods.append(current)
            current = None
    if current is not None:
        current.update(station_direct=None, sign_at_direct=None)  # turns direct after the window
        periods.append(current)
    return periods


def new_and_full_moons(jd0: float, jd1: float) -> list[dict]:
    out = []
    elong = lambda t: _wrap(_lon(t, swe.MOON) - _lon(t, swe.SUN))  # noqa: E731
    grid = _grid(jd0, jd1, 0.25)
    for phase, angle in (("new moon", 0.0), ("full moon", 180.0)):
        f = lambda t, x=angle: _wrap(elong(t) - x)  # noqa: E731
        for a, b in zip(grid, grid[1:]):
            fa, fb = f(a), f(b)
            if (fa < 0) != (fb < 0) and abs(fa) < 90 and abs(fb) < 90:
                jd = _bisect(f, a, b, fa)
                lon = _lon(jd, swe.MOON)
                out.append({"phase": phase, "utc": _utc(jd), "sign": C.SIGNS[int(lon // 30)],
                            "degree": round(lon % 30, 2)})
    return sorted(out, key=lambda e: e["utc"])


def _kind(flag: int, table) -> str:
    for bit, label in table:
        if flag & bit:
            return label
    raise ValueError(f"Unknown eclipse type flag {flag}")


def eclipses(jd0: float, jd1: float) -> list[dict]:
    C._ensure_ephe()
    out = []
    jd = jd0
    while True:
        flag, tret = swe.sol_eclipse_when_glob(jd, swe.FLG_SWIEPH, 0)
        if tret[0] >= jd1:
            break
        lon = _lon(tret[0], swe.SUN)
        out.append({"kind": "solar", "type": _kind(flag, SOLAR_TYPES), "utc": _utc(tret[0]),
                    "sign": C.SIGNS[int(lon // 30)], "degree": round(lon % 30, 2)})
        jd = tret[0] + 1
    jd = jd0
    while True:
        flag, tret = swe.lun_eclipse_when(jd, swe.FLG_SWIEPH, 0)
        if tret[0] >= jd1:
            break
        lon = _lon(tret[0], swe.MOON)
        out.append({"kind": "lunar", "type": _kind(flag, LUNAR_TYPES), "utc": _utc(tret[0]),
                    "sign": C.SIGNS[int(lon // 30)], "degree": round(lon % 30, 2)})
        jd = tret[0] + 1
    return sorted(out, key=lambda e: e["utc"])


@lru_cache(maxsize=1)
def almanac() -> dict:
    C._ensure_ephe()
    jd0, jd1 = _jd(START), _jd(END)
    bodies = dict(C.PLANETS)
    return {
        "window": {"start": START.isoformat(), "end": END.isoformat()},
        "sign_periods": {name: sign_periods(name, body, jd0, jd1) for name, body in C.PLANETS},
        "retrogrades": {name: retrograde_periods(name, bodies[name], jd0, jd1) for name in STATION_BODIES},
        "lunations": new_and_full_moons(jd0, jd1),
        "eclipses": eclipses(jd0, jd1),
    }
