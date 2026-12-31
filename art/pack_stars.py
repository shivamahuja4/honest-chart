"""Packs the star catalogue and constellation lines for the 3D birth sky into two small binary files.

    python pack_stars.py stars.6.json constellations.lines.json OUT_DIR

Source: https://github.com/ofrohn/d3-celestial/tree/master/data (BSD 3-Clause; notice in web/public/sky/CREDITS.txt).
stars.bin: per star, little-endian uint16 right ascension, uint16 declination, uint8 magnitude, uint8 colour index.
lines.bin: per segment, five uint16: 1 for a zodiac constellation, then RA and Dec of both ends. J2000 throughout.
"""
import json
import struct
import sys

ZODIAC = {"Ari", "Tau", "Gem", "Cnc", "Leo", "Vir", "Lib", "Sco", "Oph", "Sgr", "Cap", "Aqr", "Psc"}
stars, lines, out = json.load(open(sys.argv[1])), json.load(open(sys.argv[2])), sys.argv[3]


def ra(v):
    return round((v % 360) / 360 * 65535)


def dec(v):
    return round((v + 90) / 180 * 65535)


with open(f"{out}/stars.bin", "wb") as f:
    for s in stars["features"]:
        a, d = s["geometry"]["coordinates"]
        mag, bv = s["properties"]["mag"], float(s["properties"]["bv"] or 0.6)
        f.write(struct.pack("<HHBB", ra(a), dec(d), round((min(max(mag, -2), 6) + 2) / 8 * 255), round((min(max(bv, -0.4), 2) + 0.4) / 2.4 * 255)))
with open(f"{out}/lines.bin", "wb") as f:
    for c in lines["features"]:
        for part in c["geometry"]["coordinates"]:
            for (a0, d0), (a1, d1) in zip(part, part[1:]):
                f.write(struct.pack("<5H", int(c["id"] in ZODIAC), ra(a0), dec(d0), ra(a1), dec(d1)))
