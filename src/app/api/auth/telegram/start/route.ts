import type { NextRequest } from "next/server";
import { db } from "@/db/client";
import { startLoginLink } from "@/lib/auth/login-link";
import { AUTH_START_RATE_LIMIT, clientIpFrom, hitRateLimit, rateLimitKey } from "@/lib/rate-limit";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * POST /api/auth/telegram/start
 * Creates a login link token bound to this browser (httpOnly cookie) and
 * returns {token, botUrl, expiresAt}. The page opens botUrl and polls
 * /api/auth/telegram/status?t=<token>.
 */
export async function POST(request: NextRequest): Promise<Response> {
  const limit = await hitRateLimit(db, rateLimitKey("auth_start", clientIpFrom(request.headers)), AUTH_START_RATE_LIMIT);
  if (!limit.allowed) {
    return Response.json(
      { error: "rate_limited" },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }
  const { token, botUrl, expiresAt } = await startLoginLink();
  return Response.json({ token, botUrl, expiresAt: expiresAt.toISOString() }, { headers: NO_STORE });
}
