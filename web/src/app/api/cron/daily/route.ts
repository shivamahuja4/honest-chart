import { revalidateTag } from "next/cache";

import { EVERGREEN_TAG } from "@/lib/evergreen";
import { DAILY_TAG } from "@/lib/sky";

// Called once a day by Vercel Cron (web/vercel.json), just after midnight US Eastern time. Marks every "today"
// page stale with no grace period, so the next visitor gets the new day. Evergreen pages are marked stale too, so
// texts approved in the content repo appear within a day; visitors keep the old copy while it rebuilds.
// Vercel sends the CRON_SECRET.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  revalidateTag(DAILY_TAG, { expire: 0 });
  revalidateTag(EVERGREEN_TAG, { expire: 31_536_000 });
  return Response.json({ revalidated: [DAILY_TAG, EVERGREEN_TAG], at: new Date().toISOString() });
}
