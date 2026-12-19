import type { NextRequest } from "next/server";
import { db } from "@/db/client";
import { createSession, getCurrentUser } from "@/lib/auth/session";
import { signInWithInitData, webAppUserView } from "@/lib/auth/webapp-login";
import { clientIpFrom, hitRateLimit, rateLimitKey, WEBAPP_AUTH_RATE_LIMIT } from "@/lib/rate-limit";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * POST /api/auth/telegram/webapp  body: {initData}
 * Mini App sign-in. Validates initData (signature with TELEGRAM_BOT_TOKEN,
 * at most 24 hours old), upserts the Telegram user and sets a session cookie
 * that also works inside Telegram's iframe. Returns
 * {user: {firstName, hasPhone, locale}, session: "new" | "existing"}.
 * initData is never logged or echoed.
 */
export async function POST(request: NextRequest): Promise<Response> {
  const limit = await hitRateLimit(db, rateLimitKey("webapp_auth", clientIpFrom(request.headers)), WEBAPP_AUTH_RATE_LIMIT);
  if (!limit.allowed) {
    return Response.json(
      { error: "rate_limited" },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) throw new Error("TELEGRAM_BOT_TOKEN is not set");

  const body: unknown = await request.json().catch(() => null);
  const initData = typeof body === "object" && body !== null && "initData" in body ? body.initData : undefined;

  const current = await getCurrentUser();
  const result = await signInWithInitData(db, initData, botToken, { currentUserId: current?.id });
  if (!result.ok) {
    return Response.json({ error: "invalid_init_data", reason: result.reason }, { status: 401, headers: NO_STORE });
  }
  if (!result.reuseSession) await createSession(result.user.id, "miniapp");
  return Response.json(
    { user: webAppUserView(result.user, result.firstName), session: result.reuseSession ? "existing" : "new" },
    { headers: NO_STORE },
  );
}
