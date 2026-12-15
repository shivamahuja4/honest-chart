"""Turn a local birth date and clock time into a UT moment.

Convention (docs/CALCULATIONS.md, section "Birth time"): a birth time is the wall-clock time at the
birth place, in that place's IANA zone. The UTC offset is the one in force on that date according to
the IANA tz database (Python's zoneinfo). A clock time that never existed (skipped by a daylight-saving
change) is refused, and a clock time that happened twice must be resolved by the caller with
`ambiguous="earlier"` or `"later"`.
"""
from dataclasses import dataclass
from datetime import date, datetime, time, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError


class BirthTimeError(ValueError):
    """The date, time or zone cannot be turned into one UT moment."""

    def __init__(self, code: str, message: str, options: list | None = None):
        super().__init__(message)
        self.code = code
        self.message = message
        self.options = options or []


@dataclass(frozen=True)
class BirthMoment:
    local: datetime  # aware, in the birth zone
    utc: datetime  # aware, UTC
    time_known: bool


def _zone(tz_name: str) -> ZoneInfo:
    try:
        return ZoneInfo(tz_name)
    except (ZoneInfoNotFoundError, ValueError):
        raise BirthTimeError("unknown_timezone", f"Unknown time zone: {tz_name}")


def resolve(birth_date: date, birth_time: time | None, tz_name: str, ambiguous: str | None = None) -> BirthMoment:
    """Resolve a local birth date and time to UT.

    birth_time None means the time is unknown: the chart is cast for local noon.
    """
    tz = _zone(tz_name)
    time_known = birth_time is not None
    wall = datetime.combine(birth_date, birth_time if time_known else time(12, 0))

    earlier = wall.replace(tzinfo=tz, fold=0)
    later = wall.replace(tzinfo=tz, fold=1)
    if earlier.utcoffset() == later.utcoffset():
        local = earlier
    else:
        # The offsets differ, so this wall time is either repeated (clocks went back) or skipped
        # (clocks went forward). A skipped time does not survive a round trip through UTC.
        roundtrip = earlier.astimezone(timezone.utc).astimezone(tz).replace(tzinfo=None)
        if roundtrip != wall:
            raise BirthTimeError(
                "nonexistent_time",
                f"{wall:%H:%M} on {wall:%Y-%m-%d} did not exist in {tz_name}: the clocks skipped it "
                "for daylight saving. Please check the birth time.",
            )
        options = [
            {"choice": "earlier", "utc_offset": _fmt_offset(earlier)},
            {"choice": "later", "utc_offset": _fmt_offset(later)},
        ]
        if ambiguous == "earlier":
            local = earlier
        elif ambiguous == "later":
            local = later
        else:
            raise BirthTimeError(
                "ambiguous_time",
                f"{wall:%H:%M} on {wall:%Y-%m-%d} happened twice in {tz_name} because the clocks went back. "
                "Choose the earlier or the later one.",
                options,
            )
    return BirthMoment(local=local, utc=local.astimezone(timezone.utc), time_known=time_known)


def local_day_bounds(birth_date: date, tz_name: str) -> tuple[datetime, datetime]:
    """UT start and end of a local calendar day (for unknown-time Moon ranges)."""
    tz = _zone(tz_name)
    start = datetime.combine(birth_date, time(0, 0)).replace(tzinfo=tz)
    end = datetime.combine(birth_date, time(23, 59, 59)).replace(tzinfo=tz)
    return start.astimezone(timezone.utc), end.astimezone(timezone.utc)


def _fmt_offset(dt: datetime) -> str:
    total = int(dt.utcoffset().total_seconds() // 60)
    sign = "+" if total >= 0 else "-"
    h, m = divmod(abs(total), 60)
    return f"{sign}{h:02d}:{m:02d}"


def format_offset(dt: datetime) -> str:
    return _fmt_offset(dt)
