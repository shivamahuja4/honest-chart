import type { ChartInput } from "./chart";

// POST birth data to an engine tool through the rate-limited proxy. A birth time that happened twice (clocks went
// back) answers 409: we retry once with the earlier of the two, as the birth chart does by default. `births` names the
// body keys holding birth data ("." when the body itself is the birth data).
export async function postEngine<T>(endpoint: string, body: Record<string, unknown>, births: string[]): Promise<{ data: T } | { error: string }> {
  try {
    let r = await send(endpoint, body);
    if (r.status === 409) {
      let retry: Record<string, unknown> = { ...body };
      for (const k of births) {
        if (k === ".") {
          retry = { ...retry, ambiguous: retry.ambiguous ?? "earlier" };
          continue;
        }
        const b = retry[k] as ChartInput | undefined;
        if (b) retry[k] = { ...b, ambiguous: b.ambiguous ?? "earlier" };
      }
      r = await send(endpoint, retry);
    }
    const data = await r.json().catch(() => null);
    if (r.ok) return { data };
    if (r.status === 429) return { error: "That's a lot of charts in a short time. Please wait a minute and try again." };
    return { error: data?.detail?.message ?? "Please check the birth details." };
  } catch {
    return { error: "We couldn't reach the chart engine. Check your connection and try again." };
  }
}

const send = (endpoint: string, body: Record<string, unknown>) =>
  fetch(`/api/engine/${endpoint}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
