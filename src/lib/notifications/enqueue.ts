import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@/db/schema";
import { notifications } from "@/db/schema/ops";
import type { ChatId } from "@/lib/telegram/bot-api";
import { notificationPayloadSchema, type NotificationPayloadInput } from "./payload";

/** The database or a transaction. */
export type Executor = Pick<NodePgDatabase<typeof schema>, "insert">;

export type EnqueueInput = NotificationPayloadInput & {
  channel: "telegram";
  chatId: ChatId;
  /** Owner of the recipient account, when known (deletes cascade with the user). */
  userId?: string;
  /** Send no earlier than this. Defaults to now. */
  notBefore?: Date;
};

/**
 * Queue a message. Call inside the same transaction as the change it reports,
 * so a rolled-back change never sends a message. Throws on an invalid payload.
 */
export async function enqueueNotification(db: Executor, input: EnqueueInput): Promise<{ id: string }> {
  const { channel, chatId, userId, notBefore, ...rest } = input;
  const payload = notificationPayloadSchema.parse(rest);
  const [row] = await db
    .insert(notifications)
    .values({
      channel,
      recipient: String(chatId),
      userId,
      payload,
      ...(notBefore ? { nextAttemptAt: notBefore } : {}),
    })
    .returning({ id: notifications.id });
  return row;
}
