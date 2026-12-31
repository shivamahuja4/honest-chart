import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { type BirthSkyChart, altAz, apply, ecliptic, separate, skyMatrix, starDirection, whereInSky } from "./birthSky.ts";

// The engine's own altitudes and azimuths (checked against NASA's DE421 in engine/tests/test_birth_sky.py).
const sample = JSON.parse(readFileSync(new URL("./sampleSky.json", import.meta.url), "utf8")) as BirthSkyChart;
const apart = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

test("every body lands where the engine says it stood", () => {
  const m = skyMatrix(sample);
  for (const b of sample.bodies) {
    const s = sample.sky.bodies[b.name];
    const got = altAz(apply(m, ecliptic(b.longitude, s.latitude)));
    assert.ok(Math.abs(got.altitude - s.altitude!) < 0.01, `${b.name} altitude ${got.altitude} vs ${s.altitude}`);
    assert.ok(apart(got.azimuth, s.azimuth!) < 0.02, `${b.name} azimuth ${got.azimuth} vs ${s.azimuth}`);
  }
});

test("the Ascendant rises in the east and the Midheaven is on the meridian", () => {
  const m = skyMatrix(sample);
  const asc = altAz(apply(m, ecliptic(sample.angles!.ascendant.longitude)));
  assert.ok(Math.abs(asc.altitude) < 0.01 && asc.azimuth > 45 && asc.azimuth < 135);
  assert.ok(apart(altAz(apply(m, ecliptic(sample.angles!.midheaven.longitude))).azimuth, 180) < 0.01);
});

test("stars: Regulus sits near 0° Virgo and almost on the ecliptic today", () => {
  const [x, y, z] = starDirection(152.09296, 11.96721, 0.3761); // precession to about 2027
  assert.ok(Math.abs((Math.atan2(y, x) * 180) / Math.PI - 150.2) < 0.1);
  assert.ok(Math.abs((Math.asin(z) * 180) / Math.PI - 0.46) < 0.05);
});

test("overlapping bodies are nudged just clear and distant ones stay put", () => {
  const out = separate([ecliptic(10), ecliptic(10), ecliptic(10.5), ecliptic(90)], [0.02, 0.02, 0.02, 0.02]);
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) assert.ok(Math.hypot(...out[i].map((v, k) => v - out[j][k])) >= 0.0399);
  assert.deepEqual(out[3], ecliptic(90));
});

test("words for where a body stood", () => {
  const at = (altitude: number | null, azimuth: number | null) => whereInSky({ latitude: 0, distance_au: 1, altitude, azimuth });
  assert.equal(at(13.2, 256), "13° above the horizon, in the west");
  assert.equal(at(-29, 319), "29° below the horizon, out of sight under your feet");
  assert.equal(at(0.4, 90), "Right on the horizon, in the east");
  assert.equal(at(null, null), null);
});
