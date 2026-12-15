import { revalidateTag } from "next/cache";

import { EVERGREEN_TAG } from "@/lib/evergreen";
import { changedUrls, pingIndexNow } from "@/lib/indexnow";
import { DAILY_TAG, SKY_TZ, localDate } from "@/lib/sky";

// Called once a day by Vercel Cron (web/vercel.json), just after midnight US Eastern time. Marks every "today"
// page stale with no grace period, so the next visitor gets the new day. Evergreen pages are marked stale too, so
// texts approved in the content repo appear within a day; visitors keep the old copy while it rebuilds.
// Then it tells IndexNow which URLs changed (only once the site is indexable). Vercel sends the CRON_SECRET.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  revalidateTag(DAILY_TAG, { expire: 0 });
  revalidateTag(EVERGREEN_TAG, { expire: 31_536_000 });
  let indexnow: { sent: number; status: number | null } | { error: string };
  try {
    indexnow = await pingIndexNow(await changedUrls(localDate(new Date(), SKY_TZ)));
  } catch (e) {
    console.error("IndexNow ping failed", e);
    indexnow = { error: String(e) };
  }
  return Response.json({ revalidated: [DAILY_TAG, EVERGREEN_TAG], indexnow, at: new Date().toISOString() });
}
