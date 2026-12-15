"""Honest Chart compute API."""
import datetime as dt
from typing import Literal

from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

import birth_time as bt
import chart as C
from cities import search_cities

app = FastAPI(title="Honest Chart engine", version="0.1.0")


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


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/ready")
def ready():
    ok = C.ephemeris_ready()
    return JSONResponse({"ephemeris_files": ok}, status_code=200 if ok else 503)


@app.post("/api/chart")
def chart(req: ChartRequest):
    return _chart(req)


@app.post("/api/big-three")
def big_three(req: ChartRequest):
    result = _chart(req)
    return {"big_three": C.big_three(result), "time_known": result["time_known"], "moment": result["moment"]}


@app.get("/api/cities")
def cities(q: str = Query(..., min_length=2, max_length=80), limit: int = Query(10, ge=1, le=25)):
    return JSONResponse({"results": search_cities(q, limit)},
                        headers={"Cache-Control": "public, max-age=86400, s-maxage=604800"})
