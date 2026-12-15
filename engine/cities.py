"""City search over the GeoNames cities15000 dataset (CC BY 4.0, https://www.geonames.org/).

Results are ranked by match quality, then by population.
"""
from functools import lru_cache
from pathlib import Path

CITIES_FILE = Path(__file__).parent / "cities15000.txt"


@lru_cache(maxsize=1)
def load_cities() -> list[dict]:
    if not CITIES_FILE.exists():
        raise FileNotFoundError(f"Cities file not found at {CITIES_FILE}")
    cities = []
    with open(CITIES_FILE, encoding="utf-8") as f:
        for line in f:
            parts = line.rstrip("\n").split("\t")
            if len(parts) < 18:
                continue
            try:
                cities.append({
                    "name": parts[1],
                    "search": parts[2].lower(),
                    "country": parts[8],
                    "admin1": parts[10],
                    "lat": float(parts[4]),
                    "lon": float(parts[5]),
                    "timezone": parts[17],
                    "population": int(parts[14] or 0),
                })
            except ValueError:
                continue
    cities.sort(key=lambda c: c["population"], reverse=True)
    return cities


def search_cities(query: str, limit: int = 10) -> list[dict]:
    q = query.strip().lower()
    if len(q) < 2:
        return []
    prefix, word, inner = [], [], []
    for c in load_cities():
        s = c["search"]
        if s.startswith(q):
            prefix.append(c)
            if len(prefix) >= limit:
                break
        elif f" {q}" in f" {s}":
            word.append(c)
        elif q in s:
            inner.append(c)
    results = (prefix + word + inner)[:limit]
    return [{k: c[k] for k in ("name", "country", "admin1", "lat", "lon", "timezone")} for c in results]
