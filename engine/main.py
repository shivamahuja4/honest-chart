"""Stars Explained compute API."""
import datetime as dt
import hmac
import os
from functools import lru_cache
from typing import Literal

from fastapi import Depends, FastAPI, Header, HTTPException, Query
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

import birth_time as bt
import chart as C
from cities import search_cities
import almanac
import sky
import skyview
import tools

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


@app.post("/api/big-three", dependencies=[Depends(require_site_key)])
def big_three(req: ChartRequest):
    result = _chart(req)
    return {"big_three": C.big_three(result), "time_known": result["time_known"], "moment": result["moment"]}


@app.post("/api/saturn-return", dependencies=[Depends(require_site_key)])
def saturn_return(req: ChartRequest):
    result = _chart(req)
    return {**tools.saturn_returns(result), "moment": result["moment"], "time_known": result["time_known"]}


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


class SkyViewRequest(BaseModel):
    # The viewer's place, in a POST body like birth data, so locations stay out of access logs.
    latitude: float = Field(..., ge=-89.9, le=89.9)
    longitude: float = Field(..., ge=-180, le=180)
    start: dt.datetime | None = Field(None, description="UTC start; defaults to now")
    hours: int = Field(skyview.MAX_HOURS, ge=1, le=skyview.MAX_HOURS)


@app.post("/api/sky-view", dependencies=[Depends(require_site_key)])
def sky_view(req: SkyViewRequest):
    start = req.start or dt.datetime.now(dt.timezone.utc)
    if start.tzinfo is None:
        start = start.replace(tzinfo=dt.timezone.utc)
    if not (dt.datetime(1801, 1, 1, tzinfo=dt.timezone.utc) <= start <= dt.datetime(2399, 12, 1, tzinfo=dt.timezone.utc)):
        raise HTTPException(422, {"code": "date_out_of_range", "message": "Dates from 1801 to 2399 are supported."})
    try:
        return skyview.sky_view(req.latitude, req.longitude, start, req.hours)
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
