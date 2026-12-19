import "server-only";
import { revalidatePath } from "next/cache";
import { InvalidPhoneError } from "@/lib/auth/users";
import { ForbiddenError } from "@/lib/auth/permissions";
import { NoTableAvailableError, TableDoesNotFitError, TableTakenError } from "@/lib/bookings/create";
import { BookingNotMovableError } from "@/lib/bookings/move-table";
import { BookingNotReschedulableError } from "@/lib/bookings/reschedule";
import {
  BookingInPastError,
  BookingNotRemindableError,
  NoGuestTelegramError,
  ReminderRecentlySentError,
} from "@/lib/bookings/send-reminder";
import { InvalidTransitionError } from "@/lib/bookings/state-machine";
import { BookingNotFoundError } from "@/lib/bookings/transition";
import type { ActionErrorCode, ActionResult } from "../types";

/** Map domain errors to codes the client translates. Unknown errors are logged, not leaked. */
export function toErrorCode(error: unknown): ActionErrorCode {
  if (error instanceof ForbiddenError) return "forbidden";
  if (error instanceof BookingNotFoundError) return "not_found";
  if (
    error instanceof InvalidTransitionError ||
    error instanceof BookingNotMovableError ||
    error instanceof BookingNotReschedulableError ||
    error instanceof BookingNotRemindableError
  ) {
    return "invalid_transition";
  }
  if (error instanceof TableTakenError) return "table_taken";
  if (error instanceof TableDoesNotFitError) return "table_does_not_fit";
  if (error instanceof NoTableAvailableError) return "no_table";
  if (error instanceof InvalidPhoneError) return "invalid_phone";
  if (error instanceof NoGuestTelegramError) return "no_telegram";
  if (error instanceof ReminderRecentlySentError) return "reminder_recently_sent";
  if (error instanceof BookingInPastError) return "booking_in_past";
  return "unknown";
}

export function fail(error: unknown, where: string): ActionResult<never> {
  const code = toErrorCode(error);
  // Log the error type and Postgres code only: messages can carry personal data (e.g. a phone in a unique-key error).
  if (code === "unknown") {
    const name = error instanceof Error ? error.name : typeof error;
    const pgCode = typeof error === "object" && error !== null && "code" in error ? String(error.code) : undefined;
    console.error(`[admin] ${where} failed`, { name, pgCode });
  }
  return { ok: false, error: code };
}

export function invalid(): ActionResult<never> {
  return { ok: false, error: "invalid" };
}

export function forbidden(): ActionResult<never> {
  return { ok: false, error: "forbidden" };
}

/** Refresh every screen of the branch. */
export function revalidateBranch(slug: string): void {
  revalidatePath(`/admin/b/${slug}`, "layout");
}
