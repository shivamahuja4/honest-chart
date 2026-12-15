from datetime import date

import horoscope_check as H
import sky

# 15 Dec 2026, US Eastern: Moon in Pisces all day; Moon square Uranus 5:18 AM, opposition Mars 12:48 PM,
# trine Venus 4:32 PM (see test_sky / the engine).
FACTS = sky.sign_facts(sky.daily_sky(date(2026, 12, 15), "America/New_York"))


def test_true_text_passes():
    text = ("The Moon moves through your 12th house today, so rest counts. At 12:48 PM the Moon is in "
            "opposition to Mars, and at 4:32 PM the Moon trines Venus, softening the day.")
    assert H.check_text(text, FACTS["Aries"]) == []


def test_invented_aspect_is_caught():
    problems = H.check_text("Venus square Saturn asks you to slow down.", FACTS["Aries"])
    assert any("Venus square Saturn" in p for p in problems)


def test_invented_ingress_station_and_phase_are_caught():
    p = H.check_text("Mercury enters Capricorn. Saturn turns direct under a full moon.", FACTS["Aries"])
    assert len(p) == 3


def test_wrong_house_and_time_are_caught():
    p = H.check_text("At 9:15 AM something shifts in your 5th house.", FACTS["Aries"])
    assert any("9:15 AM" in x for x in p) and any("5th house" in x for x in p)


def test_mentioning_the_next_full_moon_is_allowed():
    assert H.check_text("Hold that thought until the next full moon.", FACTS["Leo"]) == []
