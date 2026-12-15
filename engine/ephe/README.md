# Swiss Ephemeris data files

| File | Covers | Used for |
|---|---|---|
| `sepl_18.se1` | Planets, 1800 to 2400 | Sun to Pluto |
| `semo_18.se1` | Moon, 1800 to 2400 | Moon, nodes, Lilith |
| `seas_18.se1` | Main asteroids, 1800 to 2400 | Chiron |

Source: https://github.com/aloistr/swisseph/tree/master/ephe (Astrodienst AG), used under the AGPL option of
the Swiss Ephemeris licence, like the rest of this project. If a file is missing, `chart.py` raises
`EphemerisMissing` instead of falling back to the lower-precision Moshier ephemeris, and `/ready` returns 503.
