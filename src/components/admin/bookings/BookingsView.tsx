"use client";

import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Object3D } from "@/components/art/Object3D";
import {
  changeBookingStatus,
  createPhoneBooking,
  moveBooking,
  rescheduleBookingAction,
  sendBookingReminder,
  updateBookingNote,
} from "@/lib/admin/actions/bookings";
import { formatDate } from "@/lib/admin/dates";
import { freeTablesFor, isBlocking, lateMinutes } from "@/lib/admin/floor-state";
import { firstName, formatPhone, hhmm } from "@/lib/admin/format";
import { shiftDate } from "@/lib/admin/params";
import { localMidnightMs } from "@/lib/admin/time-client";
import { ADMIN_BOOKING_STATUSES, type AdminBookingStatus, type FloorBooking, type FloorRules, type FloorTable } from "@/lib/admin/types";
import { useAutoRefresh, useNow } from "../hooks";
import { BookingPanel } from "../panel/BookingPanel";
import { NewBookingPanel } from "../panel/NewBookingPanel";
import { Chip } from "../ui/Chip";
import { BUTTON, INPUT_ON_PAGE, STATUS_TONE, cx } from "../ui/styles";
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
const dayPill = "flex h-19 shrink-0 flex-col items-center justify-center rounded-full transition-colors";
const FILTER_STATUSES = ADMIN_BOOKING_STATUSES.filter((s) => s !== "expired");

export function BookingsView({ branchId, filters, today, serverNow, rows, dayBookings, tables, rules }: Props) {
  const t = useTranslations("Admin.bookings");
  const tf = useTranslations("Admin.floor");
  const tb = useTranslations("Admin.booking");
  const locale = useLocale();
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
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden px-3 pb-3 md:px-4 md:pb-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label={t("days")} className="no-scrollbar -mx-3 flex max-w-[calc(100%+1.5rem)] gap-1.5 overflow-x-auto px-3 md:mx-0 md:px-0">
          <Link href={href({ date: shiftDate(filters.date, -1) })} aria-label={tf("prevDay")} className={cx(dayPill, "w-12 bg-surface hover:bg-tile-strong")}>
            <ChevronLeft aria-hidden size={22} strokeWidth={2.3} />
          </Link>
          {days.map((d) => (
            <Link
              key={d}
              href={href({ date: d })}
              aria-current={d === filters.date ? "date" : undefined}
              className={cx(dayPill, "w-15", d === filters.date ? "bg-plum text-white" : "bg-surface hover:bg-tile-strong")}
            >
              <span className={cx("text-xs", d === filters.date ? "text-white/85" : "text-muted")}>
                {d === today ? tf("today") : formatDate(noon(d), "weekdayShort", locale)}
              </span>
              <span className="text-xl leading-tight font-extrabold tabular">{formatDate(noon(d), "day", locale)}</span>
            </Link>
          ))}
          <Link href={href({ date: shiftDate(filters.date, 1) })} aria-label={tf("nextDay")} className={cx(dayPill, "w-12 bg-surface hover:bg-tile-strong")}>
            <ChevronRight aria-hidden size={22} strokeWidth={2.3} />
          </Link>
        </nav>
        <form action={pathname} className="grid w-full grid-cols-2 items-center gap-2 md:flex md:w-auto" role="search">
          {filters.date !== today && <input type="hidden" name="date" value={filters.date} />}
          <label className="sr-only" htmlFor="bk-status">
            {t("status")}
          </label>
          <select id="bk-status" name="status" defaultValue={filters.status} className={cx(INPUT_ON_PAGE, "text-sm md:w-48")}>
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
            className={cx(INPUT_ON_PAGE, "text-sm md:w-52")}
          />
          <button type="submit" className={cx(BUTTON.white, "col-span-2 min-h-12")}>
            {t("apply")}
          </button>
          <button type="button" onClick={() => setCreating(true)} className={cx(BUTTON.outline, "hidden min-h-12 md:inline-flex")}>
            <Plus aria-hidden size={18} strokeWidth={2.6} /> {tf("newBooking")}
          </button>
        </form>
      </div>

      <p className="flex flex-wrap gap-x-5 gap-y-1 px-1 text-[15px] text-muted">
        {[
          [rows.length, t("countBookings", { count: rows.length })],
          [guests, t("countGuests", { count: guests })],
          [unconfirmed, t("countUnconfirmed", { count: unconfirmed })],
        ].map(([count, text]) => (
          <span key={String(text)}>
            <b className="text-lg font-extrabold text-ink tabular">{count}</b> {text}
          </span>
        ))}
      </p>

      <div className="relative min-h-0 flex-1 overflow-auto rounded-lg bg-surface">
        {/* Phones: a list. Wider screens: the full table. */}
        <ul className="px-2 py-1 md:hidden">
          {rows.map((b) => (
            <li key={b.id} className="border-b border-line py-1 last:border-0">
              <button type="button" onClick={() => setSelected(b.id)} className="flex w-full items-center gap-3 rounded-md px-3 py-3 text-left hover:bg-tile">
                <span className="w-14 shrink-0 text-lg font-extrabold tracking-[-0.02em] tabular">{hhmm(b.startsAt)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] leading-tight font-bold">{b.name ?? tf("walkInGuest")}</span>
                  <span className="mt-0.5 block truncate text-[13px] text-muted">
                    {tf("partyMeta", { count: b.partySize })}, {b.tableId ? tf("table", { label: label(b.tableId) }) : tb("noTable")}
                  </span>
                </span>
                <StatusChip booking={b} now={now} today={filters.date === today} />
              </button>
            </li>
          ))}
        </ul>

        <table className="hidden w-full min-w-[760px] border-collapse text-left text-[15px] md:table">
          <thead className="sticky top-0 z-10 bg-surface text-[13px] text-muted">
            <tr className="border-b border-line">
              {["time", "guest", "phone", "guests", "table", "source", "status"].map((h) => (
                <th key={h} scope="col" className="px-4 py-3.5 font-medium first:pl-6">
                  {t(`col.${h}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((b) => (
              <tr
                key={b.id}
                onClick={() => setSelected(b.id)}
                className={cx(
                  "cursor-pointer border-b border-line transition-colors last:border-b-0",
                  selected === b.id ? "bg-orchid-soft" : "hover:bg-tile",
                )}
              >
                <td className="py-3.5 pr-4 pl-6 text-lg font-extrabold tracking-[-0.02em] tabular">{hhmm(b.startsAt)}</td>
                <td className="px-4 py-3.5 font-bold">
                  <button type="button" className="rounded-sm text-left hover:underline" onClick={() => setSelected(b.id)}>
                    {b.name ?? tf("walkInGuest")}
                  </button>
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap text-ink-2 tabular">{formatPhone(b.phone) || "–"}</td>
                <td className="px-4 py-3.5 font-semibold tabular">{b.partySize}</td>
                <td className="px-4 py-3.5 font-semibold">{label(b.tableId)}</td>
                <td className="px-4 py-3.5 text-ink-2">{tf(`source.${b.source}`)}</td>
                <td className="px-4 py-3.5">
                  <StatusChip booking={b} now={now} today={filters.date === today} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && (
          <div className="flex flex-col items-center gap-5 p-10 text-center text-base text-muted">
            <Object3D name="calendar" sizes="150px" className="w-32" />
            {t("empty")}
          </div>
        )}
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

/** Status in one word; today's late guests say how late instead. */
function StatusChip({ booking: b, now, today }: { booking: FloorBooking; now: number; today: boolean }) {
  const tf = useTranslations("Admin.floor");
  const late = today ? lateMinutes(b, now) : 0;
  return <Chip tone={late > 0 ? "alert" : STATUS_TONE[b.status]}>{late > 0 ? tf("lateBy", { minutes: late }) : tf(`status.${b.status}`)}</Chip>;
}
