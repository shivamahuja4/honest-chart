"""Checks a day of horoscope texts against the engine's facts for that day.

Rejects any text that names a transit the engine did not compute: an aspect, sign change, station or lunar phase
that isn't in the day's facts, a house number no event falls in for that sign, or a clock time no event happens
at. The texts themselves live in the private content repo; this checker is public code.

    python horoscope_check.py path/to/2026-12-16.json [more.json ...]

Weekly files ({"kind": "weekly", "start": a Monday}, each sign with "text" and "love") and monthly files
({"kind": "monthly", "month": "YYYY-MM"}) are checked against every day of their period.
"""
import json
import re
import sys
from datetime import date, timedelta

import chart as C
import sky

BODIES = [n for n, _ in sky.BODIES]
BODY_RE = "|".join(BODIES)
ASPECT_RE = "|".join(a for a, _ in C.ASPECTS)
SIGN_RE = "|".join(C.SIGNS)
PHASE_RE = r"new moon|full moon|first quarter|last quarter"
ORDINALS = {f"{n}{s}": n for n, s in [(1, "st"), (2, "nd"), (3, "rd")] + [(n, "th") for n in range(4, 13)]}


def _clock(local_time: str) -> str:
    h, m = map(int, local_time.split(":"))
    return f"{(h + 11) % 12 + 1}:{m:02d} {'AM' if h < 12 else 'PM'}"


def check_text(text: str, facts: dict) -> list[str]:
    """Problems with one sign's text, given that sign's facts from sky.sign_facts()."""
    problems = []
    low = text.lower()

    aspects = {(a["a"], a["aspect"], a["b"]) for a in facts["aspects"]}
    aspects |= {(b, asp, a) for a, asp, b in aspects}
    for a, asp, b in re.findall(rf"\b({BODY_RE})\b\s+(?:is\s+(?:in\s+)?(?:an?\s+)?|makes\s+an?\s+|forms\s+an?\s+)?({ASPECT_RE})s?\b(?:\s+(?:with|to))?\s+(?:your\s+ruler\s+)?\(?\b({BODY_RE})\b", text):
        if (a, asp, b) not in aspects:
            problems.append(f"names {a} {asp} {b}, which isn't exact today")

    ingresses = {(e["body"], e["sign"]) for e in facts["ingresses"]}
    for body, sign in re.findall(rf"\b({BODY_RE})\b\s+(?:enters|moves into|moves back into|slips into|arrives in)\s+({SIGN_RE})\b", text):
        if (body, sign) not in ingresses:
            problems.append(f"says {body} enters {sign}, which doesn't happen today")

    stations = {(s["body"], s["direction"]) for s in facts["stations"]}
    for body, direction in re.findall(rf"\b({BODY_RE})\b\s+(?:turns|stations|goes)\s+(retrograde|direct)\b", text):
        if (body, direction) not in stations:
            problems.append(f"says {body} turns {direction}, which doesn't happen today")

    phases = {p["phase"] for p in facts["lunar_phases"]}
    for phase in set(re.findall(PHASE_RE, low)):
        if phase not in phases and not re.search(rf"(next|last|coming|upcoming|recent)\s+{phase}", low):
            problems.append(f"mentions a {phase}, but there isn't one today")

    houses = set(facts["allowed_houses"]) if "allowed_houses" in facts else {
        facts["moon"]["house_at_start"], facts["moon"]["house_at_end"], facts["ruler_position"]["house"]}
    houses |= {e["house"] for e in facts["ingresses"]} | {s["house"] for s in facts["stations"]}
    houses |= {p["house"] for p in facts["lunar_phases"]} | {h for a in facts["aspects"] for h in a["houses"]}
    for word in re.findall(r"\b(\d{1,2}(?:st|nd|rd|th))\s+house\b", text):
        n = ORDINALS.get(word)
        if n is None or n not in houses:
            problems.append(f"mentions your {word} house, but no event today falls there for this sign")

    times = {_clock(e["local_time"]) for group in ("ingresses", "aspects", "stations", "lunar_phases") for e in facts[group]}
    for t in re.findall(r"\b(\d{1,2}:\d{2}\s?[AP]M)\b", text):
        if t.replace("  ", " ") not in times:
            problems.append(f"gives the time {t}, but nothing happens then today")
    return problems


def check_day(doc: dict) -> dict[str, list[str]]:
    day = sky.daily_sky(date.fromisoformat(doc["date"]), doc.get("timezone", "America/New_York"))
    facts = sky.sign_facts(day)
    out = {}
    for sign, entry in doc["signs"].items():
        if sign not in facts:
            out[sign] = [f"unknown sign {sign}"]
            continue
        problems = check_text(entry["text"], facts[sign])
        if problems:
            out[sign] = problems
    return out


# ---------- Weekly, monthly and love horoscopes ----------

def period_days(doc: dict) -> tuple[date, int]:
    """First day and length of a weekly ({"kind": "weekly", "start"}) or monthly ({"kind": "monthly", "month"}) file."""
    if doc.get("kind") == "weekly":
        start = date.fromisoformat(doc["start"])
        if start.weekday() != 0:
            raise ValueError(f"weekly start {start} is not a Monday")
        return start, 7
    if doc.get("kind") == "monthly":
        y, m = map(int, doc["month"].split("-"))
        start = date(y, m, 1)
        nxt = date(y + (m == 12), m % 12 + 1, 1)
        return start, (nxt - start).days
    raise ValueError('kind must be "weekly" or "monthly"')


def period_facts(start: date, days: int, tz: str) -> dict:
    """Every day's facts merged per sign (the Moon included, so a text may name any of its moves in the period)."""
    merged: dict[str, dict] = {}
    for i in range(days):
        facts = sky.sign_facts(sky.daily_sky(start + timedelta(days=i), tz))
        for sign, f in facts.items():
            m = merged.setdefault(sign, {"aspects": [], "ingresses": [], "stations": [], "lunar_phases": [], "allowed_houses": set()})
            for k in ("aspects", "ingresses", "stations", "lunar_phases"):
                m[k] += f[k]
            m["allowed_houses"] |= {f["moon"]["house_at_start"], f["moon"]["house_at_end"], f["ruler_position"]["house"]}
            m["allowed_houses"] |= {e["house"] for k in ("ingresses", "stations", "lunar_phases") for e in f[k]}
            m["allowed_houses"] |= {h for a in f["aspects"] for h in a["houses"]}
    return merged


def check_period(doc: dict) -> dict[str, list[str]]:
    """Weekly and monthly texts (and the weekly love text): no event outside the period, and no clock times, since
    the page lists every event with its exact time beside the text."""
    start, days = period_days(doc)
    facts = period_facts(start, days, doc.get("timezone", "America/New_York"))
    out = {}
    for sign, entry in doc["signs"].items():
        if sign not in facts:
            out[sign] = [f"unknown sign {sign}"]
            continue
        problems = []
        for field in ("text", "love"):
            if field not in entry:
                if field == "text" or doc["kind"] == "weekly":
                    problems.append(f"missing {field}")
                continue
            body = entry[field]
            problems += [f"{field}: {p}" for p in check_text(body, facts[sign])]
            if re.search(r"\b\d{1,2}:\d{2}\b|\b\d{1,2}\s?[AP]M\b", body):
                problems.append(f"{field}: gives a clock time; the page lists the times")
        if problems:
            out[sign] = problems
    return out


def check_file(doc: dict) -> dict[str, list[str]]:
    return check_period(doc) if doc.get("kind") in ("weekly", "monthly") else check_day(doc)


def main(paths: list[str]) -> int:
    failed = 0
    for path in paths:
        with open(path, encoding="utf-8") as f:
            result = check_file(json.load(f))
        for sign, problems in result.items():
            for p in problems:
                print(f"{path}: {sign}: {p}")
        failed += bool(result)
    print(f"checked {len(paths)} file(s), {failed} with problems")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
