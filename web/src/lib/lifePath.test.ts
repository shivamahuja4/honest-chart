import assert from "node:assert/strict";
import { test } from "node:test";

import { lifePath } from "./lifePath.ts";

// Worked by hand, the usual method: reduce month, day and year separately, keep 11, 22 and 33.
test("reduces month, day and year separately", () => {
  assert.equal(lifePath("1990-07-15")?.number, 5); // 7 + (1+5) + (1+9+9+0=19, 10, 1) = 14 -> 5
  assert.equal(lifePath("1987-12-25")?.number, 8); // 12->3, 25->7, 1987->25->7: 3+7+7=17 -> 8
});

test("keeps master numbers", () => {
  assert.equal(lifePath("1980-11-02")?.number, 22); // 11 + 2 + (1+9+8+0=18 -> 9) = 22, kept
  assert.equal(lifePath("1981-11-11")?.number, 5); // 11 + 11 + (19 -> 10 -> 1) = 23 -> 5
});

test("rejects a malformed date", () => {
  assert.equal(lifePath("15/07/1990"), null);
  assert.equal(lifePath("1993-02-29"), null);
});
