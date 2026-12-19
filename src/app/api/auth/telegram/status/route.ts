import type { NextRequest } from "next/server";
import { db } from "@/db/client";
import { pollLoginLink } from "@/lib/auth/login-link";
import { AUTH_STATUS_RATE_LIMIT, clientIpFrom, hitRateLimit, rateLimitKey } from "@/lib/rate-limit";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * GET /api/auth/telegram/status?t=<token>
 * Polled by the web login page. Returns {status: "ok"} once (and sets the
 * session cookie), otherwise {status: "pending" | "expired"}.
 */
export async function GET(request: NextRequest): Promise<Response> {
  const limit = await hitRateLimit(db, rateLimitKey("auth_status", clientIpFrom(request.headers)), AUTH_STATUS_RATE_LIMIT);
  if (!limit.allowed) {
    return Response.json(
      { status: "rate_limited" },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }
  const status = await pollLoginLink(request.nextUrl.searchParams.get("t"));
  return Response.json({ status }, { headers: NO_STORE });
}
