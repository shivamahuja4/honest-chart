import assert from "node:assert/strict";
import { test } from "node:test";

import { type Ahead, byWeek, clock, highlights, HOUSE_TOPICS, ord } from "./transits.ts";

const at = (local: string) => ({ utc: new Date(local).toISOString(), local, local_time: local.slice(11, 16) });
const ahead: Ahead = {
  start: "2026-12-25", end: "2027-01-23", timezone: "America/New_York",
  exact: [
    { ...at("2027-01-05T09:00:00-05:00"), transit: "Saturn", natal: "Sun", aspect: "square", natal_sign: "Cancer", transit_sign: "Aries", retrograde: false },
    { ...at("2026-12-31T23:30:00-05:00"), transit: "Venus", natal: "Mars", aspect: "trine", natal_sign: "Taurus", transit_sign: "Capricorn", retrograde: false },
  ],
  houses: [{ ...at("2027-01-02T10:00:00-05:00"), transit: "Mercury", house: 4, retrograde: true }],
  moons: [{ ...at("2027-01-07T15:24:00-05:00"), phase: "new moon", sign: "Capricorn", display: "", house: null }],
};

test("highlights keep slow planets, house changes and Moons, in time order", () => {
  assert.deepEqual(highlights(ahead).map((h) => h.text), ["Mercury moves back into your 4th house", "Saturn square your Sun", "New Moon in Capricorn"]);
  assert.equal(highlights(ahead)[2].note, undefined); // no birth time, no house
});

test("weeks run from the start date by the visitor's local day, and empty weeks are left out", () => {
  const weeks = byWeek(ahead.start, ahead.exact);
  assert.deepEqual(weeks.map((w) => [w.from, w.events.map((e) => e.transit)]), [["2026-12-25", ["Venus"]], ["2027-01-01", ["Saturn"]]]);
});

test("wording helpers", () => {
  assert.equal(HOUSE_TOPICS.length, 12);
  assert.deepEqual([1, 2, 3, 4, 11, 12].map(ord), ["1st", "2nd", "3rd", "4th", "11th", "12th"]);
  assert.deepEqual(["00:05", "12:00", "23:59"].map(clock), ["12:05 AM", "12:00 PM", "11:59 PM"]);
});
