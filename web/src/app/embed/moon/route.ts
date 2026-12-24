import { formatEt, getAlmanac } from "@/lib/evergreen";
import { SITE, absoluteUrl } from "@/lib/site";
import { SKY_TZ, localDate } from "@/lib/sky";
import { getMoonCalendar, getToday, nextLunations } from "@/lib/tools";

// The embeddable Moon widget: a small self-contained page other sites put in an iframe (code on /moon/widget).
// Rebuilt once a day with the daily tag, like /moon. No scripts, no cookies, no tracking; follows the visitor's
// light or dark setting. Kept out of search results; the copy-paste code carries an optional nofollow credit link.

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function moonSvg(elongation: number): string {
  const r = 50;
  const e = ((elongation % 360) + 360) % 360;
  const k = Math.cos((e * Math.PI) / 180);
  const waxing = e < 180;
  const d = `M50 0 A${r} ${r} 0 0 ${waxing ? 1 : 0} 50 100 A${(Math.abs(k) * r).toFixed(2)} ${r} 0 0 ${waxing === k > 0 ? 0 : 1} 50 0 Z`;
  return `<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true"><circle cx="50" cy="50" r="49" class="dark"/><path d="${d}" class="lit"/></svg>`;
}

export async function GET() {
  const today = await getToday();
  const [y, m] = today.split("-").map(Number);
  const [cal, almanac] = await Promise.all([getMoonCalendar(y, m), getAlmanac()]);
  const day = cal?.days.find((d) => d.date === today);
  const { nextFull, nextNew } = nextLunations(almanac, new Date(`${today}T05:00:00Z`).toISOString());
  const next = [nextFull, nextNew].filter(Boolean).sort((a, b) => a!.utc.localeCompare(b!.utc))[0];
  // The widget is built once a day, so on the day of a full or new Moon the moment may already have passed.
  const nextLabel = next && localDate(new Date(next.utc), SKY_TZ) === today ? "Today's" : "Next";
  const phase = day ? day.phase[0].toUpperCase() + day.phase.slice(1) : "Moon phase today";
  const body = day
    ? `${moonSvg(day.elongation)}<div><p class="k">Moon today</p><p class="p">${esc(phase)}</p>
<p>${Math.round(day.illumination_pct)}% lit, ${day.waxing ? "waxing" : "waning"}, in ${esc(day.sign_at_noon)}</p>
${next ? `<p class="n">${nextLabel} ${next.phase === "full moon" ? "full" : "new"} Moon: ${esc(formatEt(next.utc))}</p>` : ""}</div>`
    : `<div><p class="p">Moon phase today</p><p>Being calculated. Please check back soon.</p></div>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Moon phase today | ${esc(SITE.name)}</title>
<style>
:root{--bg:#fbf8f3;--fg:#1f1a2b;--muted:#5b5368;--lit:#6b3fa0;--dark:#e7e0f0;--line:#ddd3e8}
@media (prefers-color-scheme:dark){:root{--bg:#14111c;--fg:#f1ecf7;--muted:#b8aec7;--lit:#c7a6f2;--dark:#2c2440;--line:#3a3150}}
*{box-sizing:border-box;margin:0}body{font:14px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:var(--bg);color:var(--fg)}
main{display:flex;gap:14px;align-items:center;padding:12px 14px;border:1px solid var(--line);border-radius:14px;min-height:150px}
.lit{fill:var(--lit)}.dark{fill:var(--dark)}.k{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
.p{font:600 20px/1.2 Georgia,serif;margin:2px 0 4px}.n{color:var(--muted);font-size:13px;margin-top:4px}
a{color:var(--lit);font-size:12px}footer{margin-top:6px}
</style></head><body><main>${body}</main>
<footer><a href="${absoluteUrl("/moon")}" target="_blank" rel="noopener">Moon phase by ${esc(SITE.name)}</a></footer></body></html>`;
  return new Response(html, {
    headers: { "content-type": "text/html; charset=utf-8", "x-robots-tag": "noindex", "cache-control": "public, max-age=3600" },
  });
}
