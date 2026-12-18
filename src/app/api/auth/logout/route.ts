import { destroySession } from "@/lib/auth/session";

/** POST /api/auth/logout. The session cookie is SameSite=Lax, so cross-site POSTs carry no session. */
export async function POST(): Promise<Response> {
  await destroySession();
  return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
