import "server-only";
import { connection } from "next/server";

/**
 * The current time for a request. `connection()` marks the render as
 * request-time (Cache Components), so the clock is never baked into a
 * prerendered shell.
 */
export async function requestNow(): Promise<number> {
  await connection();
  return Date.now();
}
