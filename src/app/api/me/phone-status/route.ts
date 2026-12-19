import type { NextRequest } from "next/server";
import { db } from "@/db/client";
import { getCurrentUser } from "@/lib/auth/session";
import { clientIpFrom, hitRateLimit, PHONE_STATUS_RATE_LIMIT, rateLimitKey } from "@/lib/rate-limit";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * GET /api/me/phone-status
 * Polled by the Mini App after `requestContact`: the bot saves the phone when
 * Telegram delivers the contact message. Returns only {hasPhone}.
 */
export async function GET(request: NextRequest): Promise<Response> {
  const limit = await hitRateLimit(db, rateLimitKey("phone_status", clientIpFrom(request.headers)), PHONE_STATUS_RATE_LIMIT);
  if (!limit.allowed) {
    return Response.json(
      { error: "rate_limited" },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "signed_out" }, { status: 401, headers: NO_STORE });
  return Response.json({ hasPhone: Boolean(user.phone) }, { headers: NO_STORE });
}
