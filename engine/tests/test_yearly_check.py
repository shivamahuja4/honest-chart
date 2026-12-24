"""The yearly checker must catch the mistakes it exists for. The 2027 facts used here are public ones: a total solar
eclipse on 2 August 2027 (NASA's eclipse catalogue) and Mars retrograde from January to the start of April 2027."""
from yearly_check import MONTHS, check_doc, check_text, facts

YEAR = facts(set(range(1, 13)))
AUGUST, JANUARY, APRIL = facts({8}), facts({1}), facts({4})


def test_true_statements_pass():
    assert check_text("The total solar eclipse in Leo, your 10th house, opens a chapter.", "Scorpio", AUGUST) == []
    assert check_text("Leo and Aquarius, your 10th and 4th houses, are busy.", "Scorpio", YEAR) == []
    assert check_text("Mars turns retrograde in Virgo, your 6th house.", "Aries", JANUARY) == []
    assert check_text("Mars turns direct in your sign.", "Leo", APRIL) == []


def test_wrong_house_sign_or_month_is_caught():
    assert check_text("Leo, your 9th house, is busy.", "Scorpio", YEAR)
    assert check_text("Leo (your 9th house) is busy.", "Scorpio", YEAR)
    assert check_text("Leo and Aquarius, your 10th and 5th houses, are busy.", "Scorpio", YEAR)
    assert check_text("A solar eclipse in Virgo arrives.", "Scorpio", YEAR)
    assert check_text("The solar eclipse in Leo arrives.", "Scorpio", JANUARY)
    assert check_text("Mars turns direct in your sign.", "Virgo", APRIL)
    assert check_text("Jupiter enters Virgo.", "Virgo", AUGUST)
    assert check_text("The full Moon in your own sign is bright.", "Aries", AUGUST)


def test_days_and_missing_months_are_caught():
    assert check_text("On August 2 the sky goes dark.", "Leo", YEAR)
    assert check_doc({"leo": {"title": "", "description": "", "hook": "", "body": "", "months": {}}}) == {
        "leo": [f"{m}: missing" for m in MONTHS]}
