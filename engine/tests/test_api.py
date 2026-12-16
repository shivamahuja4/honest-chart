from fastapi.testclient import TestClient

from main import app

client = TestClient(app)
BODY = {"date": "1990-07-15", "time": "09:00", "timezone": "Europe/London", "latitude": 51.5074, "longitude": -0.1278}


def test_health_and_ready():
    assert client.get("/health").json() == {"status": "ok"}
    r = client.get("/ready")
    assert r.status_code == 200 and r.json() == {"ephemeris_files": True}


def test_chart():
    r = client.post("/api/chart", json=BODY)
    assert r.status_code == 200
    data = r.json()
    assert data["settings"]["zodiac"] == "tropical"
    assert data["moment"]["utc_offset"] == "+01:00"


def test_big_three():
    r = client.post("/api/big-three", json=BODY)
    assert r.json()["big_three"] == {"sun": "Cancer", "moon": "Aries", "moon_options": None, "rising": "Virgo"}


def test_unknown_time():
    r = client.post("/api/big-three", json={**BODY, "time": None})
    assert r.status_code == 200
    assert r.json()["big_three"]["rising"] is None


def test_ambiguous_time_returns_409_with_options():
    body = {**BODY, "date": "1990-10-28", "time": "01:30", "timezone": "America/New_York"}
    r = client.post("/api/chart", json=body)
    assert r.status_code == 409
    assert r.json()["detail"]["code"] == "ambiguous_time"
    assert client.post("/api/chart", json={**body, "ambiguous": "later"}).status_code == 200


def test_skipped_time_returns_422():
    r = client.post("/api/chart", json={**BODY, "date": "1990-04-01", "time": "02:30", "timezone": "America/New_York"})
    assert r.status_code == 422 and r.json()["detail"]["code"] == "nonexistent_time"


def test_bad_inputs():
    assert client.post("/api/chart", json={**BODY, "latitude": 95}).status_code == 422
    assert client.post("/api/chart", json={**BODY, "house_system": "regiomontanus"}).status_code == 422
    assert client.post("/api/chart", json={**BODY, "date": "1700-01-01"}).status_code == 422


def test_cities():
    r = client.get("/api/cities", params={"q": "new york"})
    first = r.json()["results"][0]
    assert first["name"] == "New York City" and first["timezone"] == "America/New_York"
    assert "max-age" in r.headers["cache-control"]


def test_sky_endpoint_is_cacheable_and_has_the_full_moon():
    r = client.get("/api/sky", params={"date": "2026-03-03", "tz": "America/New_York"})
    assert r.status_code == 200
    assert "immutable" in r.headers["cache-control"]
    assert [p["phase"] for p in r.json()["lunar_phases"]] == ["full moon"]


def test_sky_signs_endpoint_and_bad_input():
    r = client.get("/api/sky/signs", params={"date": "2026-03-03"})
    assert r.status_code == 200 and len(r.json()["signs"]) == 12
    assert client.get("/api/sky", params={"date": "2026-03-03", "tz": "Mars/Olympus"}).status_code == 422
    assert client.get("/api/sky", params={"date": "1700-01-01"}).status_code == 422


def test_almanac_endpoint_covers_the_fixed_window():
    r = client.get("/api/almanac")
    assert r.status_code == 200
    assert "immutable" in r.headers["cache-control"]
    body = r.json()
    assert body["window"]["start"].startswith("2026-01-01") and body["window"]["end"].startswith("2029-01-01")
    assert len(body["eclipses"]) == 14
    assert {"sign_periods", "retrogrades", "lunations"} <= body.keys()


def test_engine_key_required_when_set(monkeypatch):
    monkeypatch.setenv("ENGINE_KEY", "s3cret")
    for path in ("/api/chart", "/api/big-three"):
        assert client.post(path, json=BODY).status_code == 403
        assert client.post(path, json=BODY, headers={"x-engine-key": "wrong"}).status_code == 403
        assert client.post(path, json=BODY, headers={"x-engine-key": "s3cret"}).status_code == 200
    # Cached public GETs stay open: the site's pages and the city search read them.
    assert client.get("/api/cities", params={"q": "London"}).status_code == 200
