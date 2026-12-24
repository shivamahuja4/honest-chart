"""Checks the 2027 yearly horoscopes against the almanac.

Rejects a text that puts an event in the wrong month (or in no month of the year), a planet in a sign it isn't in,
or a sign in the wrong solar house. The texts live in the private content repo; this checker is public code.

    python yearly_check.py path/to/evergreen/yearly-2027.json
"""
import json
import re
import sys
from datetime import datetime
from zoneinfo import ZoneInfo

import chart as C
from almanac import almanac

YEAR = 2027
ET = ZoneInfo("America/New_York")
MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"]
BODY = r"(Sun|Mercury|Venus|Mars|Jupiter|Saturn|Uranus|Neptune|Pluto)"
SIGN = rf"({'|'.join(C.SIGNS)}|your (?:own )?sign)"
ENTER = r"(?:enters|moves into|moves back into|slips back into|backs into|returns to|arrives in|reaches)"


def _local(utc: str) -> datetime:
    return datetime.fromisoformat(utc).astimezone(ET)


def _month(utc: str | None) -> int | None:
    """Month 1 to 12 of an event in the year, US Eastern; None outside it."""
    if not utc or _local(utc).year != YEAR:
        return None
    return _local(utc).month


def facts(months: set[int]) -> dict[str, set]:
    """Everything that happens in the given months, as (body, sign) style tuples."""
    a = almanac()
    first = datetime(YEAR, min(months), 1, tzinfo=ET)
    last = datetime(YEAR + max(months) // 12, max(months) % 12 + 1, 1, tzinfo=ET)
    f = {"enters": set(), "in": set(), "retrograde": set(), "direct": set(), "new moon": set(), "full moon": set(),
         "solar": set(), "lunar": set()}
    for body, periods in a["sign_periods"].items():
        for p in periods:
            if _month(p["start"]) in months:
                f["enters"].add((body, p["sign"]))
            if (p["start"] is None or _local(p["start"]) < last) and (p["end"] is None or _local(p["end"]) >= first):
                f["in"].add((body, p["sign"]))
    for body, periods in a["retrogrades"].items():
        for r in periods:
            for turn in ("retrograde", "direct"):
                if _month(r[f"station_{turn}"]) in months:
                    f[turn].add((body, r[f"sign_at_{turn}"]))
    for moon in a["lunations"]:
        if _month(moon["utc"]) in months:
            f[moon["phase"]].add(moon["sign"])
    for e in a["eclipses"]:
        if _month(e["utc"]) in months:
            f[e["kind"]].add(e["sign"])
    return f


def check_text(text: str, own: str, f: dict[str, set]) -> list[str]:
    problems = []
    name = lambda s: own if s.startswith("your") else s  # noqa: E731

    signs = "|".join(C.SIGNS)
    pairs = rf"\b({signs}) and ({signs}),? \(?your (\d+)(?:st|nd|rd|th) and (\d+)(?:st|nd|rd|th) houses"
    named = [x for a, b, na, nb in re.findall(pairs, text) for x in ((a, na), (b, nb))]
    named += re.findall(rf"\b({signs})\s?[,(]\s?your (\d+)(?:st|nd|rd|th)\b", re.sub(pairs, "", text))
    for sign, n in named:
        house = (C.SIGNS.index(sign) - C.SIGNS.index(own)) % 12 + 1
        if int(n) != house:
            problems.append(f"calls {sign} your {n} house; it is {house}")
    # A look ahead ("the following year", "in 2028") is not a 2027 event, so it is left to the reviewer.
    for body, sign in re.findall(rf"\b{BODY}\s+(?:then\s+|also\s+)?{ENTER}\s+{SIGN}(?! (?:the following year|in 2028))", text):
        if (body, name(sign)) not in f["enters"]:
            problems.append(f"says {body} enters {name(sign)}")
    for body, turn, sign in re.findall(rf"\b{BODY}\s+(?:also\s+)?turns (retrograde|direct)(?: in {SIGN})?", text):
        if not any(b == body and (not sign or s == name(sign)) for b, s in f[turn]):
            problems.append(f"says {body} turns {turn}{f' in {name(sign)}' if sign else ''}")
    for body, sign in re.findall(rf"\b{BODY}\s+(?:is\s+)?in {SIGN}", text):
        if (body, name(sign)) not in f["in"]:
            problems.append(f"says {body} is in {name(sign)}")
    for phase, sign in re.findall(rf"\b(new|full) Moons? in {SIGN}", text):
        if name(sign) not in f[f"{phase} moon"]:
            problems.append(f"names a {phase} Moon in {name(sign)}")
    for sign, phase in re.findall(rf"\b({'|'.join(C.SIGNS)}) (new|full) Moon", text):
        if sign not in f[f"{phase} moon"]:
            problems.append(f"names a {phase} Moon in {sign}")
    for kind, sign in re.findall(rf"\b(solar|lunar) eclipse in {SIGN}", text):
        if name(sign) not in f[kind]:
            problems.append(f"names a {kind} eclipse in {name(sign)}")
    if re.search(r"\b\d{1,2}:\d{2}\b|°|\b(?:" + "|".join(MONTHS) + r")\s+\d{1,2}\b", text, re.I):
        problems.append("gives a day, time or degree; the page shows those")
    return problems


def check_doc(doc: dict) -> dict[str, list[str]]:
    year = facts(set(range(1, 13)))
    by_month = {m: facts({i + 1}) for i, m in enumerate(MONTHS)}
    out = {}
    for slug, t in doc.items():
        own = slug.capitalize()
        problems = [f"{k}: {p}" for k in ("title", "description", "hook", "body") for p in check_text(t.get(k, ""), own, year)]
        for m in MONTHS:
            text = t.get("months", {}).get(m)
            problems += [f"{m}: {p}" for p in check_text(text, own, by_month[m])] if text else [f"{m}: missing"]
        if problems:
            out[slug] = problems
    return out


def main(path: str) -> int:
    with open(path, encoding="utf-8") as fh:
        doc = json.load(fh)
    result = check_doc(doc)
    for slug, problems in result.items():
        for p in problems:
            print(f"{slug}: {p}")
    print(f"checked {len(doc)} signs, {len(result)} with problems")
    return 1 if result else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
