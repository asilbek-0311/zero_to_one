import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db/client";
import { getCurrentUser } from "@/lib/auth/session";
import { listingPhone } from "@/lib/listings/queries";
import { cleanSource, isRobot, LISTING_ACTIONS, recordListingEvent } from "@/lib/listings/track";
import { clientIpFrom, hitRateLimit, LISTING_RATE_LIMIT, rateLimitKey } from "@/lib/rate-limit";

const NO_STORE = { "Cache-Control": "no-store" };
const LISTING_ID = /^[0-9a-f]{10}$/;
const bodySchema = z.object({ action: z.enum(LISTING_ACTIONS), source: z.unknown().optional() });

/**
 * POST /api/listings/<id> { action: "reveal" | "copy" | "call", source? }
 * "reveal" answers with the phone number: asking for it and counting it are
 * one request, so the number of requests is the number of people who saw it.
 */
export async function POST(request: NextRequest, { params }: RouteContext<"/api/listings/[id]">): Promise<Response> {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return Response.json({ error: "forbidden" }, { status: 403, headers: NO_STORE });

  const { id } = await params;
  const phone = LISTING_ID.test(id) ? await listingPhone(id) : null;
  if (!phone) return Response.json({ error: "not_found" }, { status: 404, headers: NO_STORE });
  // sendBeacon may label the body as text, so it is parsed by hand.
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "invalid" }, { status: 400, headers: NO_STORE });
  const { action, source } = body.data;

  const ip = clientIpFrom(request.headers);
  const userAgent = request.headers.get("user-agent");
  try {
    const limit = await hitRateLimit(db, rateLimitKey("listing", ip), LISTING_RATE_LIMIT);
    if (!limit.allowed) {
      return Response.json({ error: "rate_limited" }, { status: 429, headers: { ...NO_STORE, "Retry-After": String(limit.retryAfterSeconds) } });
    }
    if (!isRobot(userAgent) && !(await getCurrentUser())?.isPlatformAdmin) {
      const secret = process.env.AUTH_SECRET || process.env.TELEGRAM_WEBHOOK_SECRET;
      if (!secret) throw new Error("no server secret");
      await recordListingEvent(db, secret, {
        listingId: id,
        action,
        source: cleanSource(source),
        client: { ip, userAgent: userAgent ?? "", language: request.headers.get("accept-language") ?? "" },
      });
    }
  } catch (error) {
    // Counting must never stand between a guest and the phone number.
    console.error("listing_event_failed", error instanceof Error ? error.name : "unknown");
  }
  return action === "reveal" ? Response.json({ phone }, { headers: NO_STORE }) : new Response(null, { status: 204, headers: NO_STORE });
}
