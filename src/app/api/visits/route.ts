import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db/client";
import { getCurrentUser } from "@/lib/auth/session";
import { cleanSource, isRobot } from "@/lib/listings/track";
import { clientIpFrom, hitRateLimit, rateLimitKey, VISIT_RATE_LIMIT } from "@/lib/rate-limit";
import { forgetVisit, isTeam, recordVisit } from "@/lib/visits/record";

const bodySchema = z.object({ restaurant: z.boolean(), source: z.unknown().optional() });

const answer = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

/**
 * POST /api/visits { restaurant, source? }: someone stayed on a page
 * (src/components/public/VisitBeacon.tsx). Always a quiet answer: counting
 * must never show up for the guest.
 */
export async function POST(request: NextRequest): Promise<Response> {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return answer(403);
  // sendBeacon labels the body as text, so it is parsed by hand.
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return answer(400);

  const userAgent = request.headers.get("user-agent");
  if (isRobot(userAgent)) return answer(204);
  try {
    const ip = clientIpFrom(request.headers);
    const limit = await hitRateLimit(db, rateLimitKey("visit", ip), VISIT_RATE_LIMIT);
    if (!limit.allowed) return answer(204);
    const secret = process.env.AUTH_SECRET || process.env.TELEGRAM_WEBHOOK_SECRET;
    if (!secret) throw new Error("no server secret");
    const client = { ip, userAgent: userAgent ?? "", language: request.headers.get("accept-language") ?? "" };
    if (await isTeam(db, await getCurrentUser())) await forgetVisit(db, secret, client);
    else await recordVisit(db, secret, { source: cleanSource(body.data.source), openedRestaurant: body.data.restaurant, client });
  } catch (error) {
    console.error("visit_failed", error instanceof Error ? error.name : "unknown");
  }
  return answer(204);
}
