import { NextResponse, type NextRequest } from "next/server";
import { CHART_LIMITS, RateLimiter } from "@/lib/rateLimit";

// Runs only for the endpoints that take birth data (see `config.matcher`). It rate-limits each visitor, then forwards the
// request to the engine with the shared ENGINE_KEY, which the engine requires once it is set, so nobody can
// skip this limit by calling the engine directly. Birth data stays in the POST body and is never logged.
// Every other /api/engine/* path (cached city search, sky facts) goes through the plain rewrite in next.config.ts.

const ENGINE_URL = (process.env.ENGINE_URL ?? "http://127.0.0.1:8000").replace(/\/$/, "");
const limiter = new RateLimiter(CHART_LIMITS);

function clientIp(request: NextRequest): string {
  // On Vercel both headers are set by the platform from the connecting address, not by the browser.
  return request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
}

export function proxy(request: NextRequest) {
  const verdict = limiter.hit(clientIp(request));
  if (!verdict.ok) {
    return NextResponse.json(
      {
        detail: {
          code: "rate_limited",
          message: "That's a lot of charts in a short time. Please wait a minute and try again.",
        },
      },
      { status: 429, headers: { "Retry-After": String(verdict.retryAfter) } },
    );
  }
  const endpoint = request.nextUrl.pathname.replace(/^\/api\/engine\//, "");
  const headers = new Headers(request.headers);
  const key = process.env.ENGINE_KEY;
  if (key) headers.set("x-engine-key", key);
  return NextResponse.rewrite(new URL(`${ENGINE_URL}/api/${endpoint}`), { request: { headers } });
}

export const config = {
  matcher: ["/api/engine/chart", "/api/engine/birth-sky", "/api/engine/big-three", "/api/engine/saturn-return", "/api/engine/sun-sign", "/api/engine/chinese-zodiac",
    "/api/engine/synastry", "/api/engine/transits", "/api/engine/my-chart",
    "/api/engine/composite", "/api/engine/solar-return", "/api/engine/birth-moon"],
};
