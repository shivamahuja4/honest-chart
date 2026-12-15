"""Birth time to UT. Expected offsets come from the daylight-saving laws, not from the tz database,
so a wrong or outdated zone table fails these tests.

US 1987-2006 (Uniform Time Act as amended 1986): DST from 02:00 on the first Sunday in April to 02:00 on
the last Sunday in October; 1990: 1 April and 28 October. EST = UTC-5, EDT = UTC-4.
US war time (Act of 20 Jan 1942): clocks advanced one hour year-round from 9 Feb 1942 to 30 Sep 1945 (EWT = UTC-4).
UK 1990 (Summer Time Order): BST (UTC+1) from 25 March to 28 October.
UK 1944: British Double Summer Time (UTC+2) from 2 April to 17 September.
"""
from datetime import date, time

import pytest

import birth_time as bt

CASES = [
    ("America/New_York", date(1990, 3, 31), time(12, 0), "-05:00"),
    ("America/New_York", date(1990, 4, 1), time(1, 30), "-05:00"),
    ("America/New_York", date(1990, 4, 1), time(3, 30), "-04:00"),
    ("America/New_York", date(1990, 7, 4), time(12, 0), "-04:00"),
    ("America/New_York", date(1990, 10, 28), time(0, 30), "-04:00"),
    ("America/New_York", date(1990, 10, 28), time(3, 0), "-05:00"),
    ("America/New_York", date(1943, 1, 15), time(12, 0), "-04:00"),  # war time, in winter
    ("Europe/London", date(1990, 3, 25), time(0, 30), "+00:00"),
    ("Europe/London", date(1990, 3, 25), time(2, 30), "+01:00"),
    ("Europe/London", date(1990, 7, 15), time(9, 0), "+01:00"),
    ("Europe/London", date(1990, 10, 28), time(2, 30), "+00:00"),
    ("Europe/London", date(1944, 6, 6), time(12, 0), "+02:00"),  # double summer time
    ("Australia/Sydney", date(1990, 1, 15), time(12, 0), "+11:00"),
    ("Australia/Sydney", date(1990, 7, 15), time(12, 0), "+10:00"),
]


@pytest.mark.parametrize("tz,d,t,offset", CASES)
def test_offsets_follow_the_law(tz, d, t, offset):
    m = bt.resolve(d, t, tz)
    assert bt.format_offset(m.local) == offset


def test_skipped_time_is_refused():
    with pytest.raises(bt.BirthTimeError) as e:
        bt.resolve(date(1990, 4, 1), time(2, 30), "America/New_York")
    assert e.value.code == "nonexistent_time"


def test_repeated_time_needs_a_choice():
    with pytest.raises(bt.BirthTimeError) as e:
        bt.resolve(date(1990, 10, 28), time(1, 30), "America/New_York")
    assert e.value.code == "ambiguous_time"
    assert [o["utc_offset"] for o in e.value.options] == ["-04:00", "-05:00"]
    earlier = bt.resolve(date(1990, 10, 28), time(1, 30), "America/New_York", "earlier")
    later = bt.resolve(date(1990, 10, 28), time(1, 30), "America/New_York", "later")
    assert (later.utc - earlier.utc).total_seconds() == 3600


def test_unknown_time_uses_local_noon():
    m = bt.resolve(date(1990, 7, 15), None, "Europe/London")
    assert not m.time_known
    assert m.local.hour == 12 and m.utc.hour == 11


def test_unknown_zone():
    with pytest.raises(bt.BirthTimeError) as e:
        bt.resolve(date(1990, 7, 15), time(9, 0), "Mars/Olympus_Mons")
    assert e.value.code == "unknown_timezone"
