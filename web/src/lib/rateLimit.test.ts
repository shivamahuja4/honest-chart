// Run with `npm test` (Node's built-in test runner; no extra dependencies).
import assert from "node:assert/strict";
import { test } from "node:test";
import { RateLimiter } from "./rateLimit.ts";

const T0 = 1_000_000;

test("allows up to the per-minute limit, then refuses until the minute is over", () => {
  const rl = new RateLimiter({ perMinute: 3, perDay: 100 });
  for (let i = 0; i < 3; i++) assert.deepEqual(rl.hit("a", T0 + i), { ok: true });
  const no = rl.hit("a", T0 + 10_000);
  assert.equal(no.ok, false);
  assert.equal(!no.ok && no.retryAfter, 50);
  assert.deepEqual(rl.hit("a", T0 + 60_000), { ok: true });
});

test("counts each visitor separately", () => {
  const rl = new RateLimiter({ perMinute: 1, perDay: 100 });
  assert.equal(rl.hit("a", T0).ok, true);
  assert.equal(rl.hit("a", T0).ok, false);
  assert.equal(rl.hit("b", T0).ok, true);
});

test("the daily limit holds across minutes and resets after a day", () => {
  const rl = new RateLimiter({ perMinute: 10, perDay: 2 });
  assert.equal(rl.hit("a", T0).ok, true);
  assert.equal(rl.hit("a", T0 + 120_000).ok, true);
  const no = rl.hit("a", T0 + 240_000);
  assert.equal(no.ok, false);
  assert.equal(rl.hit("a", T0 + 86_400_000).ok, true);
});

test("refused requests are not counted", () => {
  const rl = new RateLimiter({ perMinute: 1, perDay: 2 });
  assert.equal(rl.hit("a", T0).ok, true);
  for (let i = 0; i < 5; i++) assert.equal(rl.hit("a", T0 + 1).ok, false);
  assert.equal(rl.hit("a", T0 + 60_000).ok, true);
});
