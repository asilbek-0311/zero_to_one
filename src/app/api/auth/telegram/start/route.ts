import { startLoginLink } from "@/lib/auth/login-link";

/**
 * POST /api/auth/telegram/start
 * Creates a login link token bound to this browser (httpOnly cookie) and
 * returns {token, botUrl, expiresAt}. The page opens botUrl and polls
 * /api/auth/telegram/status?t=<token>.
 */
export async function POST(): Promise<Response> {
  const { token, botUrl, expiresAt } = await startLoginLink();
  return Response.json({ token, botUrl, expiresAt: expiresAt.toISOString() }, { headers: { "Cache-Control": "no-store" } });
}
