// Smoke test against the live site. Runs hourly, after each production deploy (.github/workflows/smoke.yml) and on demand:
//   SITE_URL=https://starsexplained.com ENGINE_URL=https://honest-chart-engine.vercel.app node scripts/smoke.mjs
// Uses a made-up birth (London, 15 July 1990, 9:00) whose Big Three Astro.com also gives:
// Sun in Cancer, Moon in Aries, Virgo rising. A failure exits 1, which fails the workflow and emails the repo owner.
import { chromium } from "playwright";

const SITE = (process.env.SITE_URL ?? "https://starsexplained.com").replace(/\/$/, "");
const ENGINE = (process.env.ENGINE_URL ?? "https://honest-chart-engine.vercel.app").replace(/\/$/, "");
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
};

async function status(url, init) {
  try {
    const res = await fetch(url, { redirect: "manual", ...init });
    return { code: res.status, body: await res.text() };
  } catch (err) {
    return { code: 0, body: String(err) };
  }
}

// Uptime: the engine must have its ephemeris files (503 otherwise), and the main pages must answer.
check((await status(`${ENGINE}/ready`)).code === 200, `engine /ready is 200`);
for (const path of ["/", "/birth-chart", "/birth-sky", "/my-chart", "/how-we-calculate", "/about", "/privacy", "/robots.txt", "/sitemap.xml"]) {
  const { code } = await status(`${SITE}${path}`);
  check(code === 200, `${path} is 200 (got ${code})`);
}
check((await status(`${SITE}/no-such-page-smoke`)).code === 404, "unknown page is 404");

// The chart API through the site's proxy, with birth data in the POST body only.
const api = await status(`${SITE}/api/engine/big-three`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ date: "1990-07-15", time: "09:00", timezone: "Europe/London", latitude: 51.5, longitude: -0.1667 }),
});
check(api.code === 200 && /Cancer/.test(api.body) && /Aries/.test(api.body) && /Virgo/.test(api.body), "big-three API gives Cancer Sun, Aries Moon, Virgo rising");

// The engine must refuse chart requests that skip the site (and so its rate limit). Until ENGINE_KEY is set on both
// Vercel projects it answers them; that is reported as a warning on the run, not a failure, so outages stay visible.
const direct = await status(`${ENGINE}/api/big-three`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ date: "1990-07-15", time: "09:00", timezone: "Europe/London", latitude: 51.5, longitude: -0.1667 }),
});
if (direct.code === 403) check(true, "engine refuses chart requests that skip the site");
else console.log(`::warning::The engine answered a direct chart request (${direct.code}): set ENGINE_KEY on both Vercel projects`);

// The real form in a phone-sized browser: city search, submit, Big Three on screen, no sideways scroll.
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 375, height: 800 } });
  await page.goto(`${SITE}/birth-chart`, { waitUntil: "networkidle" });
  await page.getByLabel("Birth date").fill("1990-07-15");
  await page.getByLabel("Birth time", { exact: true }).fill("09:00");
  await page.getByRole("combobox").fill("London");
  await page.getByRole("option").filter({ hasText: /London/ }).first().click();
  await page.locator('button[type="submit"]').click();
  const big3 = page.locator('section[aria-labelledby="big3-h"]');
  await big3.waitFor({ timeout: 20_000 });
  const text = await big3.innerText();
  check(/Cancer/.test(text) && /Aries/.test(text) && /Virgo/.test(text), "chart form shows Cancer, Aries, Virgo");
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  check(width <= 375, `birth chart page fits 375 px (scrollWidth ${width})`);
} catch (err) {
  check(false, `chart form flow: ${err.message.split("\n")[0]}`);
} finally {
  await browser.close();
}

if (failures.length) {
  console.error(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log("\nAll smoke checks passed");
