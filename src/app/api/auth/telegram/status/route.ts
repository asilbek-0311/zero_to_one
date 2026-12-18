import type { NextRequest } from "next/server";
import { pollLoginLink } from "@/lib/auth/login-link";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * GET /api/auth/telegram/status?t=<token>
 * Polled by the web login page. Returns {status: "ok"} once (and sets the
 * session cookie), otherwise {status: "pending" | "expired"}.
 */
export async function GET(request: NextRequest): Promise<Response> {
  const status = await pollLoginLink(request.nextUrl.searchParams.get("t"));
  return Response.json({ status }, { headers: NO_STORE });
}
