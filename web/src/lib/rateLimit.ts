// Per-visitor limit on chart requests, kept in this server instance's memory. It is a first line of defence
// that costs nothing: each instance counts on its own, so a visitor spread over several instances gets a little
// more, but a script hammering the chart API is cut off within a minute. Birth data is never stored here, only
// a count per IP address, and counts expire after a day.

export type Limits = { perMinute: number; perDay: number };

export const CHART_LIMITS: Limits = { perMinute: 20, perDay: 300 };

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const MAX_KEYS = 50_000; // bounds memory: about 4 MB at worst

type Count = { minuteStart: number; minute: number; dayStart: number; day: number };

export class RateLimiter {
  private counts = new Map<string, Count>();
  private limits: Limits;
  constructor(limits: Limits) {
    this.limits = limits;
  }

  /** Counts one request for `key` and says whether it may go ahead; `retryAfter` is in seconds. */
  hit(key: string, now = Date.now()): { ok: true } | { ok: false; retryAfter: number } {
    let c = this.counts.get(key);
    if (!c) {
      if (this.counts.size >= MAX_KEYS) this.prune(now);
      c = { minuteStart: now, minute: 0, dayStart: now, day: 0 };
      this.counts.set(key, c);
    }
    if (now - c.minuteStart >= MINUTE) Object.assign(c, { minuteStart: now, minute: 0 });
    if (now - c.dayStart >= DAY) Object.assign(c, { dayStart: now, day: 0 });
    if (c.day >= this.limits.perDay) return { ok: false, retryAfter: Math.ceil((c.dayStart + DAY - now) / 1000) };
    if (c.minute >= this.limits.perMinute) return { ok: false, retryAfter: Math.ceil((c.minuteStart + MINUTE - now) / 1000) };
    c.minute++;
    c.day++;
    return { ok: true };
  }

  private prune(now: number) {
    for (const [k, c] of this.counts) if (now - c.dayStart >= DAY) this.counts.delete(k);
    // Still full (a flood of new addresses): start over rather than grow without bound.
    if (this.counts.size >= MAX_KEYS) this.counts.clear();
  }
}
