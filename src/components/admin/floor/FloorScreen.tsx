"use client";

import { useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  changeBookingStatus,
  createPhoneBooking,
  createWalkIn,
  moveBooking,
  rescheduleBookingAction,
  sendBookingReminder,
  updateBookingNote,
} from "@/lib/admin/actions/bookings";
import { playRequestChime } from "@/lib/admin/alert-sound";
import { comingIn, deriveTableStatus, freeTablesFor, goingOut, isBlocking } from "@/lib/admin/floor-state";
import { firstName, hhmm } from "@/lib/admin/format";
import { localTimeMs } from "@/lib/admin/time-client";
import type { TimeWindow } from "@/lib/admin/timeline";
import type { FloorBooking, FloorRules, FloorTable, FloorZone } from "@/lib/admin/types";
import { useAutoRefresh, useNow } from "../hooks";
import { BookingPanel, type StaffTarget } from "../panel/BookingPanel";
import { NewBookingPanel } from "../panel/NewBookingPanel";
import { WalkInPanel } from "../panel/WalkInPanel";
import { BUTTON, SEGMENT, cx } from "../ui/styles";
import { useToast } from "../ui/Toast";
import { useActionRunner } from "../useActionRunner";
import { ComingGoing, RequestsList } from "./FloorLists";
import { FloorMap, type MapTable } from "./FloorMap";
import { FloorTimeline } from "./FloorTimeline";
import { FloorToolbar } from "./FloorToolbar";
import { ZoneBar, type ZoneTab } from "./ZoneBar";

type Panel = { kind: "booking"; id: string } | { kind: "table"; id: string } | { kind: "walkin" } | { kind: "new" };

interface Props {
  branch: { id: string; slug: string };
  date: string;
  today: string;
  serverNow: number;
  window: TimeWindow;
  zones: FloorZone[];
  tables: FloorTable[];
  bookings: FloorBooking[];
  requests: FloorBooking[];
  rules: FloorRules;
}

const ALL = "all";
const NO_ZONE = "none";

export function FloorScreen(props: Props) {
  const { branch, date, today, window, zones, tables, bookings, requests, rules } = props;
  const t = useTranslations("Admin.floor");
  const tb = useTranslations("Admin.booking");
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const { run, pending } = useActionRunner();
  const toast = useToast();
  const now = useNow(props.serverNow);
  useAutoRefresh(20_000, pending);

  // Chime + toast whenever a brand-new online request arrives on refresh (SPEC §6.3).
  const seenRequests = useRef<Set<string> | null>(null);
  useEffect(() => {
    const nextIds = new Set(requests.map((r) => r.id));
    if (seenRequests.current === null) {
      seenRequests.current = nextIds;
      return;
    }
    const added = requests.filter((r) => !seenRequests.current!.has(r.id));
    seenRequests.current = nextIds;
    if (added.length === 0) return;
    playRequestChime();
    if (added.length === 1) {
      const r = added[0];
      toast.show(t("newRequestToast", { name: firstName(r.name) || t("guest"), count: r.partySize, time: hhmm(r.startsAt) }));
    } else {
      toast.show(t("newRequestsToast", { count: added.length }));
    }
  }, [requests, t, toast]);

  const isToday = date === today;
  const [atOverride, setAtOverride] = useState<number | null>(null);
  const [zone, setZone] = useState(ALL);
  const [view, setView] = useState<"map" | "timeline">("map");
  /** Phones show one side at a time: the guest list or the room. */
  const [phoneView, setPhoneView] = useState<"list" | "room">("list");
  const [panel, setPanel] = useState<Panel | null>(null);
  const [movingId, setMovingId] = useState<string | null>(null);

  // "+ Walk-in" / "+ Booking" in the top bar arrive as ?panel=…
  const urlPanel = search.get("panel");
  const [dismissedUrl, setDismissedUrl] = useState<string | null>(null);
  if (!urlPanel && dismissedUrl) setDismissedUrl(null);
  const fromUrl: Panel | null =
    urlPanel && dismissedUrl !== urlPanel ? (urlPanel === "walkin" ? { kind: "walkin" } : urlPanel === "new" ? { kind: "new" } : null) : null;
  const active = panel ?? fromUrl;

  const defaultAt = Math.min(Math.max(localTimeMs(date, "19:00"), window.start), window.end);
  const at = atOverride ?? (isToday ? now : defaultAt);
  const live = isToday && atOverride === null;

  const tableById = useMemo(() => new Map(tables.map((x) => [x.id, x])), [tables]);
  const tableLabel = useCallback((id: string | null) => (id ? (tableById.get(id)?.label ?? null) : null), [tableById]);
  const allBookings = useMemo(() => {
    const seen = new Set(bookings.map((b) => b.id));
    return [...bookings, ...requests.filter((r) => !seen.has(r.id))];
  }, [bookings, requests]);

  const closePanel = useCallback(() => {
    setPanel(null);
    setMovingId(null);
    if (urlPanel) {
      setDismissedUrl(urlPanel);
      router.replace(isToday ? pathname : `${pathname}?date=${date}`, { scroll: false });
    }
  }, [urlPanel, router, pathname, isToday, date]);

  const open = (p: Panel) => {
    setMovingId(null);
    setPanel(p);
  };

  const zoneOf = (tableId: string | null) => (tableId ? (tableById.get(tableId)?.zoneId ?? NO_ZONE) : null);
  const inZone = (table: FloorTable) => zone === ALL || (table.zoneId ?? NO_ZONE) === zone;

  const moving = movingId ? (allBookings.find((b) => b.id === movingId) ?? null) : null;
  const moveCandidates = moving
    ? freeTablesFor({
        tables,
        bookings,
        party: moving.partySize,
        start: moving.startsAt,
        blockedUntil: moving.blockedUntil,
        excludeBookingId: moving.id,
        excludeTableId: moving.tableId,
      })
    : [];
  const moveTargets = new Set(moveCandidates.map((c) => c.table.id));

  const items: MapTable[] = tables.filter(inZone).map((table) => ({
    table,
    status: deriveTableStatus(table.id, bookings, at, now),
    moveTarget: moving ? moveTargets.has(table.id) : null,
  }));

  const zoneTabs: ZoneTab[] = [
    { id: ALL, label: t("allZones"), free: 0 },
    ...zones.map((z) => ({ id: z.id, label: z.name, free: 0 })),
    ...(tables.some((x) => !x.zoneId) ? [{ id: NO_ZONE, label: t("noZone"), free: 0 }] : []),
  ].map((tab) => ({
    ...tab,
    free: tables.filter(
      (x) => x.isActive && (tab.id === ALL || (x.zoneId ?? NO_ZONE) === tab.id) && deriveTableStatus(x.id, bookings, at, now).state === "free",
    ).length,
  }));

  // ---- actions ----
  const setStatus = (b: FloorBooking, to: StaffTarget) => {
    const name = firstName(b.name) || t("guest");
    run(() => changeBookingStatus({ bookingId: b.id, to }), {
      success: tb(`done.${to}`, { name, table: tableLabel(b.tableId) ?? "–" }),
      onDone: to === "confirmed" || to === "seated" ? undefined : closePanel,
    });
  };

  const moveTo = (b: FloorBooking, tableId: string, override: boolean) => {
    run(() => moveBooking({ bookingId: b.id, tableId, override }), {
      success: tb("done.moved", { name: firstName(b.name) || t("guest"), table: tableLabel(tableId) ?? "" }),
      onDone: () => setMovingId(null),
    });
  };

  const pickTable = (item: MapTable) => {
    if (moving) {
      if (item.moveTarget) moveTo(moving, item.table.id, !moveCandidates.find((c) => c.table.id === item.table.id)?.fits);
      return;
    }
    const b = item.status.booking;
    if (b && item.status.state !== "free") open({ kind: "booking", id: b.id });
    else open({ kind: "table", id: item.table.id });
  };

  const pickBooking = (b: FloorBooking) => {
    open({ kind: "booking", id: b.id });
    const z = zoneOf(b.tableId);
    if (zone !== ALL && z && z !== zone) setZone(z);
  };

  const selectedBooking = active?.kind === "booking" ? (allBookings.find((b) => b.id === active.id) ?? null) : null;
  const selectedTableId = active?.kind === "table" ? active.id : (selectedBooking?.tableId ?? null);
  const coming = comingIn(bookings);
  const going = goingOut(bookings);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 px-3 pb-3 md:flex-row md:gap-4 md:px-4 md:pb-4">
      <div role="group" aria-label={t("view")} className={cx(SEGMENT.trackOnPage, "shrink-0 md:hidden")}>
        {(["list", "room"] as const).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={phoneView === key}
            onClick={() => setPhoneView(key)}
            className={cx(SEGMENT.item, "min-h-11 flex-1 px-3", phoneView === key ? SEGMENT.on : SEGMENT.off)}
          >
            {t(`phone.${key}`)}
            {key === "list" && requests.length > 0 && (
              <span className="ml-2 flex size-6 items-center justify-center rounded-full bg-orchid text-xs font-extrabold text-ink">{requests.length}</span>
            )}
          </button>
        ))}
      </div>

      <aside className={cx("min-h-0 flex-1 flex-col gap-3 md:flex md:w-84 md:flex-none", phoneView === "list" ? "flex" : "hidden")}>
        <RequestsList
          requests={requests}
          tableLabel={tableLabel}
          today={today}
          busy={pending}
          onAccept={(r) => setStatus(r, "confirmed")}
          onChange={(r) => {
            open({ kind: "booking", id: r.id });
            if (bookings.some((b) => b.id === r.id)) setMovingId(r.id);
          }}
          onDecline={(r) => setStatus(r, "declined")}
        />
        <ComingGoing
          coming={coming}
          going={going}
          now={now}
          live={live}
          selectedId={selectedBooking?.id ?? null}
          tableLabel={tableLabel}
          onPick={pickBooking}
        />
      </aside>

      <section className={cx("min-h-0 min-w-0 flex-1 flex-col gap-3 md:flex", phoneView === "room" ? "flex" : "hidden")}>
        <FloorToolbar
          base={pathname}
          date={date}
          today={today}
          window={window}
          at={at}
          live={live}
          view={view}
          onAt={setAtOverride}
          onView={setView}
        />
        <ZoneBar tabs={zoneTabs} current={zone} onPick={setZone} />
        {moving && (
          <div className="admin-fade-in flex items-center justify-between gap-3 rounded-lg bg-orchid py-2 pr-2 pl-5 text-[15px] font-bold text-ink">
            <span>{t("moveBanner", { name: firstName(moving.name) || t("guest"), count: moving.partySize })}</span>
            <button type="button" onClick={() => setMovingId(null)} className={BUTTON.white}>
              {tb("cancelMove")}
            </button>
          </div>
        )}
        {view === "map" ? (
          <FloorMap items={items} selectedTableId={selectedTableId} onPick={pickTable} />
        ) : (
          <FloorTimeline
            tables={tables.filter(inZone)}
            bookings={bookings}
            window={window}
            at={at}
            now={isToday ? now : null}
            selectedBookingId={selectedBooking?.id ?? null}
            onPickBooking={(id) => open({ kind: "booking", id })}
            onPickTable={(id) => open({ kind: "table", id })}
          />
        )}
      </section>

      {selectedBooking && (
        <BookingPanel
          key={selectedBooking.id}
          booking={selectedBooking}
          tableLabel={tableLabel(selectedBooking.tableId)}
          now={now}
          live={live || isToday}
          canMoveHere={bookings.some((b) => b.id === selectedBooking.id) && isBlocking(selectedBooking)}
          moving={movingId === selectedBooking.id}
          candidates={moveCandidates}
          busy={pending}
          onClose={closePanel}
          onStatus={(to) => setStatus(selectedBooking, to)}
          onStartMove={() => {
            setMovingId(selectedBooking.id);
            setPhoneView("room");
          }}
          onCancelMove={() => setMovingId(null)}
          onMoveTo={(tableId, override) => moveTo(selectedBooking, tableId, override)}
          onReschedule={(nextDate, nextTime, onDone) =>
            run(() => rescheduleBookingAction({ bookingId: selectedBooking.id, date: nextDate, time: nextTime }), {
              success: tb("done.rescheduled", { name: firstName(selectedBooking.name) || t("guest"), time: nextTime }),
              onDone,
            })
          }
          onSendReminder={() =>
            run(() => sendBookingReminder({ bookingId: selectedBooking.id }), {
              success: tb("done.reminded", { name: firstName(selectedBooking.name) || t("guest") }),
            })
          }
          onSaveNote={(note) =>
            run(() => updateBookingNote({ bookingId: selectedBooking.id, note }), { success: tb("done.note") })
          }
        />
      )}
      {(active?.kind === "walkin" || active?.kind === "table") && (
        <WalkInPanel
          key={active.kind === "table" ? active.id : "walkin"}
          tables={tables}
          bookings={bookings}
          rules={rules}
          now={now}
          table={active.kind === "table" ? (tableById.get(active.id) ?? null) : null}
          busy={pending}
          onClose={closePanel}
          onSeat={(req) =>
            run(() => createWalkIn({ branchId: branch.id, ...req }), {
              success: tb("done.walkIn", { count: req.partySize, table: tableLabel(req.tableId) ?? "" }),
              onDone: closePanel,
            })
          }
        />
      )}
      {active?.kind === "new" && (
        <NewBookingPanel
          loadedDate={date}
          tables={tables}
          bookings={bookings}
          rules={rules}
          busy={pending}
          onClose={closePanel}
          onSave={(req) =>
            run(() => createPhoneBooking({ branchId: branch.id, ...req }), {
              success: tb("done.created", { name: req.guestName, time: req.time }),
              onDone: closePanel,
            })
          }
        />
      )}
    </div>
  );
}
