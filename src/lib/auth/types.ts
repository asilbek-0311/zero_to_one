import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@/db/schema";

/** The app database or a transaction. Auth DB functions take it as a parameter so tests can pass their own. */
export type AuthDb = Pick<NodePgDatabase<typeof schema>, "select" | "insert" | "update" | "delete">;

export type User = typeof schema.users.$inferSelect;
