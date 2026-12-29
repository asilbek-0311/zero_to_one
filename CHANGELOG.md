# Changelog

## Unreleased — Production moves from Vercel to Hetzner

- Docker image and compose files in `deploy/`, and a deploy workflow that runs after CI on `main` (migrate, build, send over SSH, health check with automatic rollback). A `cron` container replaces the Vercel and GitHub Actions crons. DNS stays at Vercel, database and files at Neon. See `docs/SETUP.md`, "Deploy".

## Unreleased — Mood tags from open data

- `pnpm listings:enrich` (dry run; `--apply` writes): adds terrace, wifi and halal from the open-data listing details and birthday + family for banquet halls to promoted places (`src/lib/listings/enrich.ts`). Only appends missing tags in one UPDATE per place (`addBranchTags`), so team tags from `/platform/moods` stay; safe to repeat. Places that allow smoking are printed as hookah leads to call, not tagged.

## Unreleased — Public statistics

- `/stats`: the live numbers of `/platform/stats` without sign-in, for partners and juries (`?lang=ru` for Russian, `?period=today|week|month`). Cached for 15 seconds and shared by all viewers, refreshes every 30 seconds, and leaves out booking numbers and booking ids (guests show the number at the door). Not indexed by search engines. Both pages render `StatsView`.

## Unreleased — Featured partners, near me, varied placeholders

- **Partner badge and featured shelf:** direct partners (`booking_via = 'restaurant'`) get a "Партнёр / Hamkor" badge on their cards and a swipeable "Рекомендуем / Tavsiya etamiz" shelf on the home page (partners first, then places with real photos; `src/lib/restaurants/ranking.ts`, `FeaturedRail.tsx`). Concierge places say "Бронь по запросу, подтвердим по телефону". Partners and places with photos rank first in the list; new "Только партнёры" chip (`?partner=1`).
- **Near me:** "Рядом со мной" chip asks the browser for a position, keeps it rounded to ~100 m in a 1-hour `jb_near` cookie (never in the URL), and sorts by distance with "350 м от вас" on cards (`src/lib/restaurants/geo.ts`, `NearMeButton.tsx`, `QuickFilters.tsx`).
- **Two columns on phones and a bigger featured card:** the list shows two compact cards per row on phones (picture, name, one line of facts, the nearest free time; three times and the perk line from `sm` up). Featured cards are large photo cards with the name on the photo and "Подтверждение сразу" for partners; only places with a real photo are featured (`FeaturedCard.tsx`, `card-parts.tsx`).
- **Compact categories and mood chips:** cuisine tiles became one swipeable row of chips with a small round dish (~48 px instead of 160 px). A second row shows moods (date night, family, friends, business, live music, terrace, hookah, open late) only when at least 3 real places have them, with counts (`?mood=`; `src/lib/restaurants/moods.ts`). With today's data only "Допоздна" (49 places with real hours past midnight) appears; the rest come as restaurants set occasions and features.
- **Mood tagging in `/platform/moods`:** platform admins tag places in bulk (search, "untagged" filter, 40 per page, one tap per mood, saved at once with an optimistic chip). Each mood card shows how many places have it and how many more it needs before its chip appears on the home page. Saves are one atomic `UPDATE` per tap (`src/lib/platform/mood-tags.ts`, DB-tested for concurrent taps); turning an occasion off drops its perk.
- **DB tests wait their turn:** `pnpm test:db` takes a Postgres advisory lock on the shared Neon "test" branch (`vitest.db.setup.ts`), so a local run and CI (or two teammates) no longer wipe each other's rows mid-run; a second run prints a notice and waits.
- **Varied placeholder art:** places without photos get a stable per-place dish, tile colour and shape (`restaurantArt(..., seed)`), so lists are no longer a wall of identical plov or black cloches.

## Unreleased — Live statistics

- `/platform/stats`, with a button on `/platform`: the path of a guest (visited, opened a restaurant, sent a booking, confirmed, came), people on the site now, answer time, bookings and visitors per day, sources and the latest bookings. It refreshes itself every five seconds and shows no guest names or phones.
- The numbers are strict: only bookings that a guest made online and confirmed with a phone in Telegram. Demo restaurants, bookings typed in by staff, and the Joyband and restaurant teams are left out, and the page says how many were (`src/lib/platform/stats.ts`).
- Visits are counted once per person and day after three seconds on a page, without names, phones or IP addresses (`site_visits`, `POST /api/visits`). Bookings remember their source (`bookings.came_from`): a link with `?from=`, Instagram's own browser, Telegram, search engines.
- `/platform/bookings`: "Guest came" and "Did not come". The 04:00 job no longer marks bookings as no-shows at restaurants that Joyband books by phone, because nobody there can tell it who came.
- Migration: `drizzle/0009_site_visits.sql`.

## Unreleased — Dual-group Telegram routing & 1-click restaurant group connect

- **Dual-group booking alerts with backup Confirm/Decline:** incoming booking requests, auto-confirm alerts, and guest cancellations now route to both the branch's own connected Telegram group (`branches.staff_chat_id`) and the central Joyband Ops group (`TELEGRAM_STAFF_CHAT_ID`) via `resolveStaffChatIds` (`src/lib/bookings/transition.ts`, `src/lib/bookings/finalize-draft.ts`). Backup copies in the central group include the restaurant phone and full Confirm/Decline buttons (`src/lib/telegram/bot/authorize.ts`), with atomic state-machine double-tap protection.
- **1-click Telegram group connect & `/chatid`:** added migration `drizzle/0008_staff_chat_group_connect.sql` (`branches.staff_chat_title`, `telegram_link_tokens.branch_id`), 24h `startgroup=grp_<token>` deep links (`src/lib/telegram/group-connect.ts`), and bot handlers (`src/lib/telegram/bot/handlers/group-connect.ts`). Linking a group from `/admin/b/[branchSlug]/settings` or `/platform/r/[restaurantId]/b/[branchId]` saves the group ID + title and automatically switches `branches.booking_via` to `'restaurant'` (self-managed). Platform admins can also run `/chatid` in any group to retrieve its `-100…` ID.
- **`/admin` & `/platform` visibility:** added `TelegramGroupSection` in `/admin` settings and `TelegramGroupCard` in `/platform` branch pages (1-click connect, copyable link, Send test alert, disconnect, and self-managed/concierge mode toggle), plus live group status chips and `"Handled via …"` attribution (Restaurant Telegram group, Joyband group, `/platform`, `/admin`, Guest, Auto-confirmed) on `/platform/bookings`.

## Unreleased — All Tashkent restaurants bookable (concierge flow)

- **Promoted 484 real Tashkent restaurants to full bookable cards & pages:** added `branches.booking_via` (`restaurant | joyband`), `branches.hours_known`, and `branches.listing_id` (`drizzle/0007_request_bookings.sql`), OSM opening-hours parsing (`src/lib/osm-hours.ts`), and idempotent `pnpm listings:promote` (`scripts/promote-listings.ts`). Every visible Tashkent restaurant now appears like a full Joyband restaurant card (3D dish art, cuisines, district, clickable time slot pills) with a `/r/<slug>` page and Joyband's booking flow instead of only a "Show number" button.
- **Fast paginated discovery & bilingual search:** `Discovery.tsx` paginates bookable restaurants (24 per page with "Show more") and loads live slot availability only for the visible slice; bilingual Latin/Cyrillic search (`searchKey`) works across bookable restaurants; `generateStaticParams` caps build-time prerendering to the top 24 branches; unverified guessed hours (`hoursKnown = false`) are hidden from the restaurant info table.
- **Concierge operator phone:** incoming requests for `bookingVia = 'joyband'` restaurants include the restaurant's phone number in both the Telegram staff alert (`templates.ts`) and `/platform/bookings` (`PlatformBookingsView.tsx`) so the team can call and confirm in one tap.

## Unreleased — Frictionless booking UX, Approved Ticket & Platform Bookings Inbox

- **Frictionless web & Mini App booking:** confirming a booking draft in Telegram now automatically signs the web browser in (`GET /api/bookings/[id]/status`), so `/me` works immediately and repeat bookings on the website confirm in one tap without leaving the site. First-time web guests go straight to Telegram on submit (removing the extra click on Step 3); names are pre-filled from the signed-in session / Telegram profile; returning Mini App guests with a verified phone confirm inline without flashing Step 3.
- **Instant Telegram delivery:** added `scheduleNotificationDispatch` (`src/lib/notifications/dispatch-now.ts` via Next.js `after()`) and wired it into in-app/web confirm, `/admin` booking actions, `/platform/bookings` actions, and `/me` cancellations so staff groups and guests receive Telegram updates in ~1 second instead of waiting for the 5-minute cron.
- **Live Approved Ticket & Home Reminder Widget:** added a shared `BookingTicket` pass (`src/components/public/BookingTicket.tsx`) with live `requested` → `confirmed` polling (flipping to lime with haptic feedback), reservation number (`№ 4829`), relative countdown, Yandex/Google Maps directions, and a full-screen "Show to host" pass. Used on both the booking done screen and `/me`. Added `ActiveBookingBanner` at the top of the home page (web & Mini App) for signed-in guests with upcoming bookings, and an "Open ticket" Mini App button (`web_app`) on guest confirmation and reminder Telegram messages.
- **Platform bookings inbox (`/platform/bookings`):** added a central incoming bookings queue across all restaurants in `/platform` (with a live pending counter badge in `PlatformHeader`), status/branch/search filters, auto-refresh, and one-click Confirm / Decline / Cancel actions that transition via `transitionBooking` and notify guests immediately.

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
