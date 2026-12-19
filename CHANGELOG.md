# Changelog

## Unreleased — Real restaurants of Tashkent

- The data branch is merged: 1,651 places from open data (`data/`), stored in the new `listings` table with everything we know (`pnpm listings:import`, safe to run again). The 484 with a phone we trust (`is_visible`) are on the home page and the Tashkent page under the bookable ones, with search in both alphabets, cuisine filter, map and Instagram links.
- "Show number" reveals the phone, then offers Call and Copy. The phone is never in the page source. Every step is counted in the new `listing_events` table: one person counts once per restaurant and day, robots and platform admins do not count, and no personal data is stored.
- `/platform/interest`: people who asked for a number, copied it or tapped Call, by period, restaurant and source (`?from=instagram`).
- Two new cuisines, Asian and Turkish, with their own 3D dishes (sushi, simit with tea).
- Fixed: the header was wider than the screen on phones under 400 px and on tablets.
- Migrations: `drizzle/0004_listing_events.sql`, `drizzle/0005_listings.sql`.

## Unreleased — Home page motion

- Steam rises from the plov in the opening picture (a 31 KB loop laid over our own render) and the confirmation pops out of the phone in "three steps". Both stay still with "reduce motion"; the steam also with data saving, and it stops when it is off screen. Sources and steps in `design/motion`.

## Unreleased — Telegram Mini App

- The bot is now also an app: `/start` (and the website's "Open in Telegram" link, `t.me/<bot>?start=app`) answers with an "Open Joyband" button, and `pnpm telegram:setup` sets the chat menu button. It opens the same site with `?tgwa=1`; the guest is registered and signed in automatically from validated `initData`, in their own language. Booking inside Telegram skips the deep link: one tap, Telegram asks for the phone once (`requestContact`), then the booking is sent. `/me` and the staff app need no login there. Session cookie is `SameSite=None; Secure; Partitioned` only for Mini App sign-ins.

## Unreleased — New UI (branch `frontend`)

- New look for the guest site, staff app and platform admin: black, lime, sage, wood and muted teal on a sage-white page, one typeface (Onest). Rules in `docs/DESIGN.md`, tokens in `src/app/globals.css`.
- 16 own 3D objects modelled in Blender from code (`design/3d`), one dish per cuisine. A restaurant without photos shows the dish of its cuisine instead of a letter.
- Home: shape mosaic, search bar with inline labels, cuisine picture tiles, restaurant cards with the nearest free times, three-step explainer.
- Booking is now three clear steps in one card: day and time (split into daytime and evening), details, Telegram. Each step scrolls the card back to its top.
- Phones: tab bar along the bottom edge and the whole search form on the first screen of the guest site, bottom menu in the staff app, list or room view on the floor screen, bookings and guests as lists.
- Floor plan draws chairs around each table. While moving a booking, a free table can be tapped on the plan (the panel's backdrop used to swallow the tap).
- Fixed: Uzbek dates showed as "M12 19" in Chrome and caused a hydration error (`src/lib/admin/dates.ts`); occasions showed as raw keys in the booking panel; settings scrolled sideways on phones.
- New logo (`design/logo`): the J is a sofa seen from above hugging a round table, on a clover of four seats; the filled "o" is the same table. "Joy band" means the place is taken.
- `lucide-react` added for icons.
- Tests: 461 unit, 111 database, 22 end-to-end.

## Unreleased — Phase 3 guest site completion & Platform admin polish

- Added city discovery pages (`/[locale]/[city]`, e.g. `/uz/tashkent`, `/ru/tashkent`) with localized city names, SEO metadata, sitemap entries, and HTTP 404 for unknown cities.
- Added RFC 5545 `.ics` "Add to calendar" downloads (`src/lib/bookings/ics.ts`, `AddToCalendarLink.tsx`) on the booking confirmation done screen and upcoming bookings in `/me`.
- Made "No Telegram? Call to book" visible up front in the restaurant page booking widget whenever the branch has a phone number.
- Closed Platform admin gaps: added two-step delete restaurant and delete branch actions (refusing when active/upcoming blocking bookings exist), and widened the pre-sign-in `jb_admin_locale` cookie path to `/` so language switching works on `/platform` before sign-in too.

## Unreleased — Phase 2–4 follow-ups

- Auto-confirmed bookings now notify the branch staff chat without buttons (`booking_confirmed` with `audience: "staff"`).
- Enforced max 3 active future bookings per guest per branch in `finalizeDraft` (releasing the 4th draft hold immediately and informing the guest in Telegram).
- Added `completeClearingBookings` (wired into `/api/cron/tick`) to auto-complete `clearing` tables after `clearingMinutes`, and `closeStaleBookings` (wired into `/api/cron/daily`) to close stale `seated`/`clearing` bookings at 04:00.
- Added fixed-window IP rate limits on `/api/auth/telegram/start` and `/api/auth/telegram/status`.
- "Change" on the booking confirm screen now calls `DELETE /api/bookings/[id]/status` to release the pending table hold and expire its unconfirmed link token before refreshing slots.
- Moved restaurant lookup and `notFound()` outside `<Suspense>` on `/[locale]/r/[slug]` and added a localized `not-found.tsx` so unknown slugs return HTTP 404.
- Upgraded `branches.perks` and demo seeds to per-locale `{ uz, ru, en }` objects (keeping legacy `"uz / ru"` string fallback in `localizePerk`).
- Added `--color-telegram`, `--color-telegram-hover`, and `--color-hairline-strong` tokens in `src/app/globals.css` and replaced hardcoded hex/border-opacity classes in `/admin`.
- Staff floor & branch picker: Web Audio chime + toast on incoming online requests, "Change time" (`rescheduleBooking` with overlap protection) and "Send reminder" (`sendManualReminder`) actions in `BookingPanel`, and live stats (open requests, seated tables, free/total tables) on `/admin`.
- Staff invites: added `staff_invites` table (`drizzle/0002_staff_invites.sql`), one-time Telegram `/start invite_…` deep links with explicit Accept/Decline confirmation, and owner-only team management & invite creation/revocation in `/admin/b/[branchSlug]/settings`.
- Tests: 307 unit, 81 database.

## Unreleased — Step 3–5: demo data, auth, notifications, deploy

- Demo seed (`pnpm db:seed`): 3 fictional restaurants, 5 branches, zones, tables, guests and bookings; re-runnable, touches only `is_demo` rows.
- Own sessions (hashed token, httpOnly cookie), single-use Telegram login/booking link tokens bound to the starting browser, Mini App `initData` validation, phone normalisation, branch/restaurant-scoped permissions.
- Telegram Bot API client, notification queue (uz/ru templates, SKIP LOCKED dispatcher, retries with backoff).
- Jobs: expire web holds, reminders 2–3 h before, no-shows, cleanup. `/api/cron/tick` every 5 min via GitHub Actions, `/api/cron/daily` via Vercel cron (04:00 Tashkent).
- Deployed on Vercel (Hobby) from GitHub `main`: https://joyband.vercel.app. Build runs DB migrations first.
- Tests: 149 unit, 36 database.

## Unreleased — Step 1–2: setup and booking core

- Next.js 16.5 (App Router, Cache Components), Tailwind v4, TypeScript strict, pnpm.
- Neon Postgres via node-postgres + Drizzle; one connection module (`src/db/client.ts`) so the DB can move to a Uzbek host by changing `DATABASE_URL`.
- Schema for users, sessions, Telegram link tokens, restaurants, branches, memberships, zones, tables, guests, bookings, booking events, notifications, rate limits, events.
- Double booking blocked in the database: `btree_gist` exclusion constraint on table + `[starts_at, blocked_until)` for pending, requested, confirmed, seated and clearing bookings. Buffer is part of the range.
- Availability engine (`src/lib/availability/slots.ts`): slots, notice, days ahead, party limits, split shifts, after-midnight closing, smallest-table suggestion.
- Booking creation with auto table pick and retry on conflicts; expired web holds release their table.
- Booking state machine.
- i18n with next-intl: `uz` (default), `ru`, `en` (falls back to Russian); `proxy.ts` locale routing.
- Design tokens from the agreed prototype (`docs/prototype`).
- Tests: 38 unit, 5 database concurrency tests on the Neon `test` branch.
- CI: lint, type-check, unit tests; DB tests when `TEST_DATABASE_URL` secret is set.
