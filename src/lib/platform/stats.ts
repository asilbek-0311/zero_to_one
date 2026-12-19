import { and, count, countDistinct, desc, eq, gte, inArray, max, min, notInArray, sql, sum, type AnyColumn } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@/db/schema";
import { bookings, branches, guests, restaurants, siteVisits } from "@/db/schema";
import type { BookingStatus } from "@/db/schema/enums";
import { daysBetween, localMidnight, toLocalDate } from "@/lib/time";

/**
 * Numbers for /platform/stats, the page shown to partners and juries. They are
 * strict on purpose: a booking counts only when a guest made it online and
 * confirmed a phone number in Telegram. Demo restaurants, bookings typed in by
 * staff, and everything done by the Joyband team or restaurant staff are out.
 */

type Database = Pick<NodePgDatabase<typeof schema>, "select">;

/** A draft (`pending`) or an unconfirmed one (`expired`) has no verified guest behind it. */
const UNCONFIRMED = ["pending", "expired"] as const satisfies readonly BookingStatus[];
const CAME = ["seated", "clearing", "completed"] as const satisfies readonly BookingStatus[];
const ONLINE = ["web", "telegram", "instagram"] as const;

export interface DayCount {
  /** Tashkent day, YYYY-MM-DD. */
  day: string;
  visitors: number;
  bookings: number;
}

export interface SourceCount {
  /** "instagram", "telegram"… Null: typed the address or unknown. */
  source: string | null;
  visitors: number;
  bookings: number;
}

export interface RecentBooking {
  id: string;
  createdAt: Date;
  restaurant: string;
  partySize: number;
  status: BookingStatus;
  source: string | null;
}

export interface PlatformStats {
  /** On the site in the last five minutes, whatever the period. */
  onlineNow: number;
  visitors: number;
  /** Pages they stayed on. */
  pages: number;
  openedRestaurant: number;
  bookings: number;
  /** Confirmed at least once, also when cancelled later. */
  confirmed: number;
  came: number;
  /** Different people, told apart by account or verified phone. */
  guests: number;
  /** Everyone at the table, for confirmed bookings. */
  seats: number;
  bookedRestaurants: number;
  /** Median minutes from request to answer. Null: nothing answered yet. */
  answerMinutes: number | null;
  days: DayCount[];
  sources: SourceCount[];
  recent: RecentBooking[];
  catalog: { restaurants: number; districts: number };
  /** Left out of the numbers above, so anyone can check that they were. */
  excluded: { team: number; demo: number };
  /** First day visits were counted. */
  visitsSince: string | null;
  /** When the last visit or booking was written. Null: nothing yet. */
  lastActivity: Date | null;
}

/** Days of the chart: the whole period, but never fewer than 7 or more than 60. */
export function chartDays(since: string | null, first: string | null, today: string): string[] {
  const start = since ?? first ?? today;
  const length = Math.min(60, Math.max(7, daysBetween(start, today) + 1));
  return Array.from({ length }, (_, i) => toLocalDate(new Date(localMidnight(today).getTime() - (length - 1 - i) * 86_400_000)));
}

const ONLINE_MS = 5 * 60_000;
const RECENT_LIMIT = 8;

const number = (value: unknown) => Number(value ?? 0);

/** True for Joyband admins and active restaurant staff. */
const isTeamMember = (userId: AnyColumn) => sql`exists (
  select 1 from users tu where tu.id = ${userId} and (
    tu.is_platform_admin or exists (select 1 from memberships tm where tm.user_id = tu.id and tm.status = 'active')
  )
)`;

/** `since` is a Tashkent day (YYYY-MM-DD); null means from the start. */
export async function platformStats(db: Database, since: string | null, now: Date = new Date()): Promise<PlatformStats> {
  const today = toLocalDate(now);

  // Every booking a guest confirmed online, marked when it must not count.
  const online = db
    .select({
      id: bookings.id,
      createdAt: bookings.createdAt,
      day: sql<string>`to_char(${bookings.createdAt} at time zone 'Asia/Tashkent', 'YYYY-MM-DD')`.as("day"),
      status: bookings.status,
      partySize: bookings.partySize,
      cameFrom: bookings.cameFrom,
      branchId: bookings.branchId,
      place: sql<string>`${branches.name}`.as("place"),
      guest: sql<string | null>`coalesce(${guests.userId}::text, ${guests.phone})`.as("guest"),
      // Cancelled later, but the restaurant had said yes.
      confirmed: sql<boolean>`(${bookings.status} in ('confirmed', 'seated', 'clearing', 'completed', 'no_show') or exists (
        select 1 from booking_events e where e.booking_id = ${bookings.id} and e.to_status = 'confirmed'
      ))`.as("confirmed"),
      answerSeconds: sql<number | null>`(
        select extract(epoch from
          min(a.created_at) filter (where a.from_status = 'requested' and a.to_status in ('confirmed', 'declined'))
          - min(a.created_at) filter (where a.to_status = 'requested'))
        from booking_events a where a.booking_id = ${bookings.id}
      )`.as("answer_seconds"),
      isDemo: restaurants.isDemo,
      byTeam: sql<boolean>`(${isTeamMember(guests.userId)} or ${isTeamMember(bookings.createdByUserId)})`.as("by_team"),
    })
    .from(bookings)
    .innerJoin(branches, eq(branches.id, bookings.branchId))
    .innerJoin(restaurants, eq(restaurants.id, branches.restaurantId))
    .leftJoin(guests, eq(guests.id, bookings.guestId))
    .where(and(notInArray(bookings.status, [...UNCONFIRMED]), inArray(bookings.source, [...ONLINE])))
    .as("online");
  const real = and(eq(online.isDemo, false), sql`not ${online.byTeam}`);
  const period = since ? gte(online.createdAt, localMidnight(since)) : undefined;
  const realInPeriod = and(real, period);
  const visited = since ? gte(siteVisits.day, since) : undefined;

  const [[total], [left], perDay, perSource, recent, [visits], visitDays, visitSources, [everVisited], [catalog]] = await Promise.all([
    db
      .select({
        bookings: count(),
        confirmed: sql<number>`count(*) filter (where ${online.confirmed})`.mapWith(Number),
        came: sql<number>`count(*) filter (where ${inArray(online.status, [...CAME])})`.mapWith(Number),
        guests: countDistinct(online.guest),
        seats: sql<number>`coalesce(sum(${online.partySize}) filter (where ${online.confirmed}), 0)`.mapWith(Number),
        places: countDistinct(online.branchId),
        answer: sql<string | null>`percentile_cont(0.5) within group (order by ${online.answerSeconds})`,
        last: max(online.createdAt),
      })
      .from(online)
      .where(realInPeriod),
    db
      .select({
        team: sql<number>`count(*) filter (where ${online.byTeam} and not ${online.isDemo})`.mapWith(Number),
        demo: sql<number>`count(*) filter (where ${online.isDemo})`.mapWith(Number),
      })
      .from(online)
      .where(period),
    // The chart may reach further back than the period, so these two are not cut to it.
    db.select({ day: online.day, n: count() }).from(online).where(real).groupBy(online.day),
    db.select({ source: online.cameFrom, n: count() }).from(online).where(realInPeriod).groupBy(online.cameFrom),
    db
      .select({
        id: online.id,
        createdAt: online.createdAt,
        restaurant: online.place,
        partySize: online.partySize,
        status: online.status,
        source: online.cameFrom,
      })
      .from(online)
      .where(realInPeriod)
      .orderBy(desc(online.createdAt))
      .limit(RECENT_LIMIT),
    db
      .select({
        visitors: count(),
        pages: sum(siteVisits.pages),
        opened: sql<number>`count(*) filter (where ${siteVisits.openedRestaurant})`.mapWith(Number),
      })
      .from(siteVisits)
      .where(visited),
    db.select({ day: siteVisits.day, n: count() }).from(siteVisits).groupBy(siteVisits.day),
    db.select({ source: siteVisits.source, n: count() }).from(siteVisits).where(visited).groupBy(siteVisits.source),
    db
      .select({
        first: min(siteVisits.day),
        last: max(siteVisits.updatedAt),
        now: sql<number>`count(*) filter (where ${gte(siteVisits.updatedAt, new Date(now.getTime() - ONLINE_MS))})`.mapWith(Number),
      })
      .from(siteVisits),
    db
      .select({ restaurants: count(), districts: countDistinct(branches.district) })
      .from(branches)
      .innerJoin(restaurants, eq(restaurants.id, branches.restaurantId))
      .where(and(eq(restaurants.isDemo, false), eq(restaurants.status, "published"), eq(branches.status, "published"))),
  ]);

  const firstDay = [...perDay, ...visitDays].map((d) => d.day).toSorted()[0] ?? null;
  const at = (rows: readonly { day: string; n: number }[], day: string) => rows.find((r) => r.day === day)?.n ?? 0;
  const names = new Set([...visitSources, ...perSource].map((s) => s.source));
  const from = (rows: readonly { source: string | null; n: number }[], source: string | null) => rows.find((r) => r.source === source)?.n ?? 0;
  const last = [total.last, everVisited.last].filter((d) => d !== null).map((d) => new Date(d).getTime());

  return {
    onlineNow: everVisited.now,
    visitors: visits.visitors,
    pages: number(visits.pages),
    openedRestaurant: visits.opened,
    bookings: total.bookings,
    confirmed: total.confirmed,
    came: total.came,
    guests: total.guests,
    seats: total.seats,
    bookedRestaurants: total.places,
    answerMinutes: total.answer === null ? null : number(total.answer) / 60,
    days: chartDays(since, firstDay, today).map((day) => ({ day, visitors: at(visitDays, day), bookings: at(perDay, day) })),
    sources: [...names]
      .map((source) => ({ source, visitors: from(visitSources, source), bookings: from(perSource, source) }))
      .toSorted((a, b) => b.bookings - a.bookings || b.visitors - a.visitors || String(a.source).localeCompare(String(b.source))),
    recent,
    catalog,
    excluded: left,
    visitsSince: everVisited.first,
    lastActivity: last.length > 0 ? new Date(Math.max(...last)) : null,
  };
}
