"use client";

import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  changeBookingStatus,
  createPhoneBooking,
  moveBooking,
  rescheduleBookingAction,
  sendBookingReminder,
  updateBookingNote,
} from "@/lib/admin/actions/bookings";
import { freeTablesFor, isBlocking, lateMinutes } from "@/lib/admin/floor-state";
import { firstName, formatPhone, hhmm } from "@/lib/admin/format";
import { shiftDate } from "@/lib/admin/params";
import { localMidnightMs } from "@/lib/admin/time-client";
import { ADMIN_BOOKING_STATUSES, type AdminBookingStatus, type FloorBooking, type FloorRules, type FloorTable } from "@/lib/admin/types";
import { useAutoRefresh, useNow } from "../hooks";
import { BookingPanel } from "../panel/BookingPanel";
import { NewBookingPanel } from "../panel/NewBookingPanel";
import { Chip } from "../ui/Chip";
import { BUTTON, INPUT, STATUS_TONE, cx } from "../ui/styles";
import { useActionRunner } from "../useActionRunner";

interface Props {
  branchId: string;
  filters: { date: string; status: AdminBookingStatus | "all"; q: string };
  today: string;
  serverNow: number;
  rows: FloorBooking[];
  dayBookings: FloorBooking[];
  tables: FloorTable[];
  rules: FloorRules;
}

const DAYS_SHOWN = 7;
const FILTER_STATUSES = ADMIN_BOOKING_STATUSES.filter((s) => s !== "expired");

export function BookingsView({ branchId, filters, today, serverNow, rows, dayBookings, tables, rules }: Props) {
  const t = useTranslations("Admin.bookings");
  const tf = useTranslations("Admin.floor");
  const tb = useTranslations("Admin.booking");
  const format = useFormatter();
  const pathname = usePathname();
  const now = useNow(serverNow);
  const { run, pending } = useActionRunner();
  useAutoRefresh(30_000, pending);
  const [selected, setSelected] = useState<string | null>(null);
  const [moving, setMoving] = useState(false);
  const [creating, setCreating] = useState(false);

  const href = (over: Partial<Props["filters"]>) => {
    const next = { ...filters, ...over };
    const params = new URLSearchParams();
    if (next.date !== today) params.set("date", next.date);
    if (next.status !== "all") params.set("status", next.status);
    if (next.q) params.set("q", next.q);
    const qs = params.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  };
  const label = (id: string | null) => (id ? (tables.find((x) => x.id === id)?.label ?? "–") : "–");
  const days = Array.from({ length: DAYS_SHOWN }, (_, i) => shiftDate(today, i));
  const booking = rows.find((b) => b.id === selected) ?? null;
  const close = () => {
    setSelected(null);
    setMoving(false);
  };
  const guests = rows.reduce((sum, b) => sum + (b.status === "cancelled" || b.status === "declined" ? 0 : b.partySize), 0);
  const unconfirmed = rows.filter((b) => b.status === "requested").length;
  const noon = (d: string) => localMidnightMs(d) + 12 * 3_600_000;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden p-4 md:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label={t("days")} className="flex max-w-full gap-1.5 overflow-x-auto pb-1">
          <Link href={href({ date: shiftDate(filters.date, -1) })} aria-label={tf("prevDay")} className={cx(BUTTON.secondary, "h-14 w-11 px-0")}>
            ‹
          </Link>
          {days.map((d) => (
            <Link
              key={d}
              href={href({ date: d })}
              aria-current={d === filters.date ? "date" : undefined}
              className={cx(
                "flex h-14 w-16 shrink-0 flex-col items-center justify-center rounded-md border transition-colors",
                d === filters.date ? "border-green-800 bg-green-800 text-white" : "border-hairline bg-surface hover:bg-ivory",
              )}
            >
              <span className="text-xs capitalize">{d === today ? tf("today") : format.dateTime(noon(d), { weekday: "short" })}</span>
              <span className="text-lg font-bold tabular">{format.dateTime(noon(d), { day: "numeric" })}</span>
            </Link>
          ))}
          <Link href={href({ date: shiftDate(filters.date, 1) })} aria-label={tf("nextDay")} className={cx(BUTTON.secondary, "h-14 w-11 px-0")}>
            ›
          </Link>
        </nav>
        <form action={pathname} className="flex flex-wrap items-center gap-2" role="search">
          {filters.date !== today && <input type="hidden" name="date" value={filters.date} />}
          <label className="sr-only" htmlFor="bk-status">
            {t("status")}
          </label>
          <select id="bk-status" name="status" defaultValue={filters.status} className={cx(INPUT, "w-44 text-sm")}>
            <option value="all">{t("allStatuses")}</option>
            {FILTER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {tf(`status.${s}`)}
              </option>
            ))}
          </select>
          <input
            type="search"
            name="q"
            defaultValue={filters.q}
            placeholder={t("search")}
            aria-label={t("search")}
            className={cx(INPUT, "w-56 text-sm")}
          />
          <button type="submit" className={BUTTON.secondary}>
            {t("apply")}
          </button>
          <button type="button" onClick={() => setCreating(true)} className={BUTTON.outline}>
            + {tf("newBooking")}
          </button>
        </form>
      </div>

      <p className="flex flex-wrap gap-5 text-sm text-muted">
        <span>
          <b className="text-ink">{rows.length}</b> {t("countBookings", { count: rows.length })}
        </span>
        <span>
          <b className="text-ink">{guests}</b> {t("countGuests", { count: guests })}
        </span>
        <span>
          <b className="text-ink">{unconfirmed}</b> {t("countUnconfirmed", { count: unconfirmed })}
        </span>
      </p>

      <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-hairline bg-surface">
        <table className="w-full min-w-[760px] border-collapse text-left text-sm">
          <thead className="sticky top-0 z-10 bg-surface text-xs font-semibold text-muted">
            <tr className="border-b border-hairline">
              {["time", "guest", "phone", "guests", "table", "source", "status"].map((h) => (
                <th key={h} scope="col" className="px-4 py-3 font-semibold">
                  {t(`col.${h}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((b) => {
              const late = filters.date === today ? lateMinutes(b, now) : 0;
              return (
                <tr
                  key={b.id}
                  onClick={() => setSelected(b.id)}
                  className={cx(
                    "cursor-pointer border-b border-hairline/60 transition-colors last:border-b-0 hover:bg-ivory",
                    selected === b.id && "bg-sage",
                  )}
                >
                  <td className="px-4 py-3 font-semibold tabular">{hhmm(b.startsAt)}</td>
                  <td className="px-4 py-3 font-semibold">
                    <button type="button" className="text-left hover:underline" onClick={() => setSelected(b.id)}>
                      {b.name ?? tf("walkInGuest")}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-muted tabular">{formatPhone(b.phone) || "–"}</td>
                  <td className="px-4 py-3 tabular">{b.partySize}</td>
                  <td className="px-4 py-3">{label(b.tableId)}</td>
                  <td className="px-4 py-3 text-muted">{tf(`source.${b.source}`)}</td>
                  <td className="px-4 py-3">
                    <Chip tone={late > 0 ? "alert" : STATUS_TONE[b.status]}>
                      {late > 0 ? tf("lateBy", { minutes: late }) : tf(`status.${b.status}`)}
                    </Chip>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-10 text-center text-sm text-muted">{t("empty")}</p>}
      </div>

      {booking && (
        <BookingPanel
          key={booking.id}
          booking={booking}
          tableLabel={label(booking.tableId)}
          now={now}
          live={filters.date === today}
          canMoveHere={isBlocking(booking)}
          moving={moving}
          candidates={freeTablesFor({
            tables,
            bookings: dayBookings,
            party: booking.partySize,
            start: booking.startsAt,
            blockedUntil: booking.blockedUntil,
            excludeBookingId: booking.id,
            excludeTableId: booking.tableId,
          })}
          busy={pending}
          onClose={close}
          onStatus={(to) =>
            run(() => changeBookingStatus({ bookingId: booking.id, to }), {
              success: tb(`done.${to}`, { name: firstName(booking.name) || tf("guest"), table: label(booking.tableId) }),
            })
          }
          onStartMove={() => setMoving(true)}
          onCancelMove={() => setMoving(false)}
          onMoveTo={(tableId, override) =>
            run(() => moveBooking({ bookingId: booking.id, tableId, override }), {
              success: tb("done.moved", { name: firstName(booking.name) || tf("guest"), table: label(tableId) }),
              onDone: () => setMoving(false),
            })
          }
          onReschedule={(nextDate, nextTime, onDone) =>
            run(() => rescheduleBookingAction({ bookingId: booking.id, date: nextDate, time: nextTime }), {
              success: tb("done.rescheduled", { name: firstName(booking.name) || tf("guest"), time: nextTime }),
              onDone,
            })
          }
          onSendReminder={() =>
            run(() => sendBookingReminder({ bookingId: booking.id }), {
              success: tb("done.reminded", { name: firstName(booking.name) || tf("guest") }),
            })
          }
          onSaveNote={(note) => run(() => updateBookingNote({ bookingId: booking.id, note }), { success: tb("done.note") })}
        />
      )}
      {creating && (
        <NewBookingPanel
          loadedDate={filters.date}
          tables={tables}
          bookings={dayBookings}
          rules={rules}
          busy={pending}
          onClose={() => setCreating(false)}
          onSave={(req) =>
            run(() => createPhoneBooking({ branchId, ...req }), {
              success: tb("done.created", { name: req.guestName, time: req.time }),
              onDone: () => setCreating(false),
            })
          }
        />
      )}
    </div>
  );
}
