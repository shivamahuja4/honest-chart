# Stars Explained

A free, accurate Western astrology website: birth charts, the Big Three, daily horoscopes written from the
real sky, and a plain explanation of how every number is calculated.

## What is here

| Folder | What it is |
|---|---|
| `engine/` | The compute API: FastAPI + Swiss Ephemeris. Natal charts, Big Three, city search |
| `web/` | The website: Next.js (App Router, TypeScript, Tailwind) |
| `docs/` | `CALCULATIONS.md` (every convention and the evidence for it), `PLAN.md` (what is being built and in what order) |

## Run the website

```bash
cd web
npm install
cp .env.example .env.local   # optional; defaults work locally
npm run dev                  # http://localhost:3000
npm run lint && npm run build
```

## Run the engine

```bash
cd engine
python -m venv .venv && . .venv/bin/activate
pip install -r requirements-dev.txt
python -m pytest -q                                  # tests, including the NASA DE421 cross-check
uvicorn main:app --reload --port 8000                # http://127.0.0.1:8000/docs
```

Example:

```bash
curl -s -X POST localhost:8000/api/big-three -H 'content-type: application/json' \
  -d '{"date":"1990-07-15","time":"09:00","timezone":"Europe/London","latitude":51.5074,"longitude":-0.1278}'
```

## Licence

The code is licensed under the GNU Affero General Public License v3.0 (see `LICENSE`), which is also the
licence under which it uses the Swiss Ephemeris by Astrodienst AG. If you run a modified version as a network
service, the AGPL requires you to offer its source to your users.

Interpretation texts (horoscopes, placement meanings) are not part of this repository and are not covered by
this licence.

City data: [GeoNames](https://www.geonames.org/), licensed under CC BY 4.0.
