"""Stars Explained compute API."""
import datetime as dt
import hmac
import os
from functools import lru_cache
from typing import Literal

from fastapi import Depends, FastAPI, Header, HTTPException, Query
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

import birth_sky
import birth_time as bt
import chart as C
from cities import search_cities
import almanac
import sky
import tools
import relations

app = FastAPI(title="Stars Explained engine", version="0.1.0")


class ChartRequest(BaseModel):
    # Birth data arrives in a POST body, never in the URL, so it stays out of access logs.
    date: dt.date
    time: dt.time | None = Field(None, description="Local clock time; omit when unknown")
    timezone: str = Field(..., examples=["America/New_York"])
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    house_system: Literal["placidus", "whole_sign", "koch", "equal", "porphyry"] = "placidus"
    node: Literal["true", "mean"] = "true"
    ambiguous: Literal["earlier", "later"] | None = None


def _chart(req: ChartRequest) -> dict:
    if not (1800 <= req.date.year <= 2399):
        raise HTTPException(422, {"code": "date_out_of_range", "message": "Dates from 1800 to 2399 are supported."})
    try:
        return C.natal_chart(req.date, req.time, req.timezone, req.latitude, req.longitude,
                             C.ChartSettings(req.house_system, req.node), req.ambiguous)
    except bt.BirthTimeError as e:
        status = 409 if e.code == "ambiguous_time" else 422
        raise HTTPException(status, {"code": e.code, "message": e.message, "options": e.options})
    except C.EphemerisMissing as e:
        raise HTTPException(503, {"code": "ephemeris_missing", "message": str(e)})


def require_site_key(x_engine_key: str | None = Header(None)) -> None:
    """Chart requests must come through the website, which rate-limits them per visitor (web/src/proxy.ts).

    The site sends ENGINE_KEY in the x-engine-key header; the same secret is set on both Vercel projects. With
    ENGINE_KEY unset (local development, CI) the check is off. The smoke test reports when it is off in production.
    """
    expected = os.environ.get("ENGINE_KEY", "")
    if expected and not hmac.compare_digest((x_engine_key or "").encode(), expected.encode()):
        raise HTTPException(403, {"code": "forbidden", "message": "Chart requests go through the website."})


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/ready")
def ready():
    ok = C.ephemeris_ready()
    return JSONResponse({"ephemeris_files": ok}, status_code=200 if ok else 503)


@app.post("/api/chart", dependencies=[Depends(require_site_key)])
def chart(req: ChartRequest):
    return _chart(req)


@app.post("/api/birth-sky", dependencies=[Depends(require_site_key)])
def birth_sky_view(req: ChartRequest):
    """The chart plus where each body stood in the local sky, for the 3D birth sky."""
    result = _chart(req)
    return {**result, "sky": birth_sky.birth_sky(result)}


@app.post("/api/big-three", dependencies=[Depends(require_site_key)])
def big_three(req: ChartRequest):
    result = _chart(req)
    return {"big_three": C.big_three(result), "time_known": result["time_known"], "moment": result["moment"]}


@app.post("/api/saturn-return", dependencies=[Depends(require_site_key)])
def saturn_return(req: ChartRequest):
    result = _chart(req)
    return {**tools.saturn_returns(result), "moment": result["moment"], "time_known": result["time_known"]}


class SynastryRequest(BaseModel):
    a: ChartRequest
    b: ChartRequest


@app.post("/api/synastry", dependencies=[Depends(require_site_key)])
def synastry(req: SynastryRequest):
    ca, cb = _chart(req.a), _chart(req.b)
    return {"a": ca, "b": cb, **relations.synastry(ca, cb)}


class TransitsRequest(BaseModel):
    birth: ChartRequest
    date: dt.date = Field(..., description="The local day to look at, where the person is now")
    timezone: str = Field(..., max_length=64, description="Where the person is now")


def _transits(req: TransitsRequest) -> tuple[dict, dict]:
    if not (1900 <= req.date.year <= 2100):
        raise HTTPException(422, {"code": "date_out_of_range", "message": "Transits cover 1900 to 2100."})
    natal = _chart(req.birth)
    try:
        bt._zone(req.timezone)
        return natal, relations.transits(natal, req.date, req.timezone)
    except bt.BirthTimeError as e:
        raise HTTPException(422, {"code": e.code, "message": e.message})
    except C.EphemerisMissing as e:
        raise HTTPException(503, {"code": "ephemeris_missing", "message": str(e)})


@app.post("/api/transits", dependencies=[Depends(require_site_key)])
def transits(req: TransitsRequest):
    natal, today = _transits(req)
    return {"natal": natal, **today}


AHEAD_DAYS = 30


@app.post("/api/my-chart", dependencies=[Depends(require_site_key)])
def my_chart(req: TransitsRequest):
    """Everything the My chart page shows, in one request: the chart, today's transits and the 30 days after today."""
    natal, today = _transits(req)
    ahead = relations.month_ahead(natal, req.date + dt.timedelta(days=1), AHEAD_DAYS, req.timezone)
    return {"natal": natal, "today": today, "ahead": ahead}


@app.post("/api/composite", dependencies=[Depends(require_site_key)])
def composite(req: SynastryRequest):
    ca, cb = _chart(req.a), _chart(req.b)
    return {"a": ca, "b": cb, **relations.composite(ca, cb)}


class SolarReturnRequest(BaseModel):
    birth: ChartRequest
    year: int = Field(..., ge=1900, le=2100)
    # Where the person spends that birthday: the return chart's houses are cast there. Defaults to the birthplace.
    timezone: str | None = Field(None, max_length=64)
    latitude: float | None = Field(None, ge=-90, le=90)
    longitude: float | None = Field(None, ge=-180, le=180)


@app.post("/api/solar-return", dependencies=[Depends(require_site_key)])
def solar_return(req: SolarReturnRequest):
    natal = _chart(req.birth)
    if req.year < req.birth.date.year:
        raise HTTPException(422, {"code": "year_before_birth", "message": "Pick a year from your birth year on."})
    where = (req.timezone, req.latitude, req.longitude)
    if any(v is not None for v in where) and not all(v is not None for v in where):
        raise HTTPException(422, {"code": "place_incomplete", "message": "Pick the place from the list."})
    tz, lat, lon = where if where[0] is not None else (req.birth.timezone, req.birth.latitude, req.birth.longitude)
    try:
        bt._zone(tz)
        sr = tools.solar_return(natal, req.year, tz, lat, lon, C.ChartSettings(req.birth.house_system, req.birth.node))
        return {"natal": natal, **sr}
    except bt.BirthTimeError as e:
        raise HTTPException(422, {"code": e.code, "message": e.message})
    except C.EphemerisMissing as e:
        raise HTTPException(503, {"code": "ephemeris_missing", "message": str(e)})


@app.post("/api/birth-moon", dependencies=[Depends(require_site_key)])
def birth_moon(req: ChartRequest):
    natal = _chart(req)
    return {"natal": natal, **tools.birth_moon(natal)}


class SunSignRequest(BaseModel):
    # A birth date is birth data: POST body only, never the URL.
    date: dt.date
    time: dt.time | None = None
    timezone: str = Field(..., max_length=64, examples=["America/New_York"])
    ambiguous: Literal["earlier", "later"] | None = None


@app.post("/api/sun-sign", dependencies=[Depends(require_site_key)])
def sun_sign(req: SunSignRequest):
    if not (1800 <= req.date.year <= 2399):
        raise HTTPException(422, {"code": "date_out_of_range", "message": "Dates from 1800 to 2399 are supported."})
    try:
        return tools.sun_sign(req.date, req.time, req.timezone, req.ambiguous)
    except bt.BirthTimeError as e:
        status = 409 if e.code == "ambiguous_time" else 422
        raise HTTPException(status, {"code": e.code, "message": e.message, "options": e.options})
    except C.EphemerisMissing as e:
        raise HTTPException(503, {"code": "ephemeris_missing", "message": str(e)})


@app.get("/api/cities")
def cities(q: str = Query(..., min_length=2, max_length=80), limit: int = Query(10, ge=1, le=25)):
    return JSONResponse({"results": search_cities(q, limit)},
                        headers={"Cache-Control": "public, max-age=86400, s-maxage=604800"})


# Sky facts are the same for everyone, so they are GET requests and cache for a long time: a past or future
# day's sky never changes.
SKY_CACHE = {"Cache-Control": "public, max-age=86400, s-maxage=31536000, immutable"}


def _sky_day(day: dt.date, tz: str) -> dict:
    if not (1900 <= day.year <= 2100):
        raise HTTPException(422, {"code": "date_out_of_range", "message": "Daily sky covers 1900 to 2100."})
    try:
        bt._zone(tz)
    except bt.BirthTimeError as e:
        raise HTTPException(422, {"code": e.code, "message": e.message})
    try:
        return sky.daily_sky(day, tz)
    except C.EphemerisMissing as e:
        raise HTTPException(503, {"code": "ephemeris_missing", "message": str(e)})


@app.get("/api/sky")
def daily_sky(date: dt.date, tz: str = Query("America/New_York", max_length=64)):
    return JSONResponse(_sky_day(date, tz), headers=SKY_CACHE)


@app.get("/api/sky/signs")
def daily_sign_facts(date: dt.date, tz: str = Query("America/New_York", max_length=64)):
    day = _sky_day(date, tz)
    return JSONResponse({"date": day["date"], "timezone": tz, "signs": sky.sign_facts(day)}, headers=SKY_CACHE)


@app.get("/api/sky/signs/period")
def period_sign_facts(start: dt.date, days: int = Query(..., ge=7, le=31), tz: str = Query("America/New_York", max_length=64)):
    """Weekly (7 days) and monthly (28 to 31 days) facts per Sun sign, for the weekly, monthly and love horoscopes."""
    _sky_day(start, tz)
    _sky_day(start + dt.timedelta(days=days - 1), tz)
    return JSONResponse(_period(start, days, tz), headers=SKY_CACHE)


@lru_cache(maxsize=64)
def _period(start: dt.date, days: int, tz: str) -> dict:
    return sky.period_sign_facts(start, days, tz)


class BirthDateRequest(BaseModel):
    date: dt.date


@app.post("/api/chinese-zodiac", dependencies=[Depends(require_site_key)])
def chinese_zodiac(req: BirthDateRequest):
    if not (1901 <= req.date.year <= 2099):
        raise HTTPException(422, {"code": "date_out_of_range", "message": "Dates from 1901 to 2099 are supported."})
    try:
        return tools.chinese_sign(req.date)
    except C.EphemerisMissing as e:
        raise HTTPException(503, {"code": "ephemeris_missing", "message": str(e)})


@app.get("/api/chinese-years")
def chinese_years():
    """Chinese New Year dates, animals and elements, 1900 to 2100: a fixed table."""
    try:
        return JSONResponse({"years": _chinese_years()}, headers=SKY_CACHE)
    except C.EphemerisMissing as e:
        raise HTTPException(503, {"code": "ephemeris_missing", "message": str(e)})


@lru_cache(maxsize=1)
def _chinese_years():
    return tools.chinese_years()


@app.get("/api/moon-calendar")
def moon_calendar(year: int = Query(..., ge=2026, le=2028), month: int = Query(..., ge=1, le=12),
                  tz: str = Query("America/New_York", max_length=64)):
    """One month of Moon phases. Years are limited to the site's fixed 2026 to 2028 window (cost guard)."""
    try:
        bt._zone(tz)
    except bt.BirthTimeError as e:
        raise HTTPException(422, {"code": e.code, "message": e.message})
    try:
        return JSONResponse(tools.moon_calendar(year, month, tz), headers=SKY_CACHE)
    except C.EphemerisMissing as e:
        raise HTTPException(503, {"code": "ephemeris_missing", "message": str(e)})


@app.get("/api/almanac")
def almanac_2026_2028():
    """Sign ingresses, retrogrades, new and full Moons and eclipses for the fixed 2026 to 2028 window."""
    try:
        return JSONResponse(almanac.almanac(), headers=SKY_CACHE)
    except C.EphemerisMissing as e:
        raise HTTPException(503, {"code": "ephemeris_missing", "message": str(e)})
