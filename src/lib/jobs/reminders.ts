import { and, eq, gt, isNull, lte, sql } from "drizzle-orm";
import { bookingEvents, bookings, guests } from "@/db/schema/bookings";
import { diningTables } from "@/db/schema/floor";
import { users } from "@/db/schema/identity";
import { branches, restaurants } from "@/db/schema/restaurants";
import { enqueueNotification } from "@/lib/notifications/enqueue";
import type { MessageLocale } from "@/lib/notifications/payload";
import { miniAppMeUrl } from "@/lib/telegram/mini-app";
import type { Database } from "./types";

/**
 * Remind guests about confirmed bookings that start in this window. The
 * window is wide because GitHub Actions cron can run several minutes late;
 * `reminder_sent_at` makes it exactly-once.
 */
export const REMINDER_WINDOW_MIN_MS = 2 * 3600_000;
export const REMINDER_WINDOW_MAX_MS = 3 * 3600_000;
const BATCH = 200;

function toLocale(value: string | null): MessageLocale {
  return value === "ru" ? "ru" : "uz";
}

/**
 * Queue a `booking_reminder` for each due booking whose guest has Telegram,
 * and set `reminder_sent_at` in the same transaction. Bookings without a
 * Telegram chat (phone bookings) are skipped and never reminded.
 */
export async function enqueueReminders(db: Database, now: Date): Promise<number> {
  const from = new Date(now.getTime() + REMINDER_WINDOW_MIN_MS);
  const to = new Date(now.getTime() + REMINDER_WINDOW_MAX_MS);
  // pg returns bigint as a string; Telegram accepts string chat ids.
  const chatId = sql<string | null>`coalesce(${users.telegramId}, ${guests.telegramId})::text`;

  return db.transaction(async (tx) => {
    const due = await tx
      .select({
        id: bookings.id,
        startsAt: bookings.startsAt,
        partySize: bookings.partySize,
        chatId,
        userId: users.id,
        userLocale: users.locale,
        restaurantName: restaurants.name,
        branchName: branches.name,
        addressUz: branches.addressUz,
        addressRu: branches.addressRu,
        tableLabel: diningTables.label,
      })
      .from(bookings)
      .innerJoin(branches, eq(branches.id, bookings.branchId))
      .innerJoin(restaurants, eq(restaurants.id, branches.restaurantId))
      .innerJoin(guests, eq(guests.id, bookings.guestId))
      .leftJoin(users, eq(users.id, guests.userId))
      .leftJoin(diningTables, eq(diningTables.id, bookings.tableId))
      .where(
        and(
          eq(bookings.status, "confirmed"),
          isNull(bookings.reminderSentAt),
          gt(bookings.startsAt, from),
          lte(bookings.startsAt, to),
          sql`${chatId} IS NOT NULL`,
        ),
      )
      .limit(BATCH)
      .for("update", { of: bookings, skipLocked: true });

    for (const row of due) {
      const locale = toLocale(row.userLocale);
      const address = (locale === "ru" ? row.addressRu : row.addressUz) ?? undefined;
      const ticketUrl = miniAppMeUrl(process.env.NEXT_PUBLIC_SITE_URL, locale) ?? undefined;
      await enqueueNotification(tx, {
        channel: "telegram",
        chatId: String(row.chatId),
        userId: row.userId ?? undefined,
        kind: "booking_reminder",
        locale,
        data: {
          bookingId: row.id,
          restaurantName: row.restaurantName,
          branchName: row.branchName,
          address,
          startsAt: row.startsAt.toISOString(),
          partySize: row.partySize,
          tableLabel: row.tableLabel ?? undefined,
          ...(ticketUrl ? { ticketUrl } : {}),
        },
      });
      await tx.update(bookings).set({ reminderSentAt: now }).where(eq(bookings.id, row.id));
      await tx.insert(bookingEvents).values({ bookingId: row.id, type: "reminder_queued", meta: { by: "cron" } });
    }
    return due.length;
  });
}
