# Joyband roadmap

This is the single source of truth for what is done and what is next.
Specs: [SPEC-MVP.md](SPEC-MVP.md) (wins on conflict) and [SPEC.md](SPEC.md). Design: [prototype/](prototype/).

## How to use this file

1. Pick the first unchecked item in the lowest open phase (or one marked `next`). Items in one phase can usually run in parallel.
2. Put your name in the item (`— @you`) in a small PR or commit before starting, so two people (or agents) don't take the same item.
3. Work on a branch, open a PR to `main`. CI (lint, type-check, unit + DB tests) must be green.
4. In the same PR: tick the box, add a one-line note (what/where), update [CHANGELOG.md](../CHANGELOG.md).
5. Merge to `main` deploys production automatically (GitHub Actions → Hetzner). Migrations run on deploy.
6. Found new work? Add an unchecked item to the right phase, with a one-line acceptance criterion.

Legend: `[x]` done · `[ ]` open · `(wip)` someone is on it · `(blocked: …)` waiting on something.

---

## Phase 0 — Infrastructure

- [x] Repo, CI (`.github/workflows/ci.yml`), branch `main` is default.
- [x] Neon Postgres (main branch = production, `test` branch = DB tests). Neon S3 bucket for files.
- [x] Vercel project `joyband` connected to GitHub; production at https://joyband.uz (www and joyband.vercel.app also attached).
- [x] Env vars on Vercel (production) and GitHub secrets (`APP_URL`, `CRON_SECRET`, `TEST_DATABASE_URL`).
- [x] Cron: `/api/cron/tick` every 5 min via GitHub Actions, `/api/cron/daily` via Vercel cron.
- [x] `joyband.uz` is the primary domain (www → apex 308); `AUTH_URL`, `NEXT_PUBLIC_SITE_URL`, GitHub `APP_URL` and the bot webhook/menu button use it.
- [ ] Preview deployments: give Preview env its own Neon branch (never the production DB), so PR previews build.
- [ ] Error tracking (Sentry, `SENTRY_DSN`) and product analytics (PostHog, `NEXT_PUBLIC_POSTHOG_KEY`).
- [ ] (wip) Move production from Vercel to the Hetzner server (`deploy/`, `.github/workflows/deploy.yml`; SETUP "Deploy"): site, bot webhook and cron work on https://joyband.uz.
- [ ] Upgrade Vercel to Pro before paid/commercial use (Hobby is non-commercial).
- [x] Notification latency: immediate `after()` dispatch right after enqueue (`src/lib/notifications/dispatch-now.ts`) wired into in-app/web confirm, staff actions, guest cancellation, and `/platform/bookings` actions; 5-min cron tick remains as retry/reminder fallback.

## Phase 1 — Core (data + booking engine) ✅

- [x] Schema, migrations, exclusion constraint against double booking (`drizzle/0001_booking_exclusion.sql`).
- [x] Availability engine `src/lib/availability/slots.ts`.
- [x] Booking creation with table pick + retries `src/lib/bookings/create.ts`; state machine.
- [x] i18n (uz default, ru; en → ru), design tokens.
- [x] Demo seed `pnpm db:seed` (fictional, `is_demo`).

## Phase 2 — Auth + Telegram

- [x] Sessions, Telegram link tokens, initData validation, permissions (`src/lib/auth/*`).
- [x] Notification queue + Bot API client + jobs (holds, reminders, no-shows, cleanup).
- [x] `transitionBooking` + `finalizeDraft` (`src/lib/bookings/`).
- [x] Bot webhook `/api/telegram/webhook` (`src/lib/telegram/bot/`): login confirm, booking confirm with contact, staff accept/decline, guest keep/cancel, `/my`, `/help`.
- [x] Webhook registered (`pnpm telegram:setup https://joyband.uz`), bot @joyband_uz_bot.
- [ ] Owner test with a real phone: book on site → confirm in bot → staff accept in group → guest notified.
- [x] Notify staff (no buttons) about auto-confirmed bookings (`booking_confirmed` with `audience: "staff"` in `finalize-draft.ts` and `templates.ts`).
- [x] Limit: max 3 active future bookings per guest per branch (`MAX_ACTIVE_FUTURE_BOOKINGS_PER_BRANCH` in `src/lib/bookings/finalize-draft.ts` + bot reply).
- [x] Auto-complete `clearing` bookings after `clearingMinutes` (SPEC-MVP §4) and close stale `seated` at 04:00 (SPEC §6) (`src/lib/jobs/close-bookings.ts`, wired into `/api/cron/tick` and `/api/cron/daily`).
- [ ] Consider grammY only if the bot grows (multi-step conversations, menus, Mini App); now raw Bot API in `src/lib/telegram/bot-api.ts`.
- [ ] Staff chat language: decide per branch (`branches.staff_locale`) — now defaults to uz.
- [ ] Decide: phone already on another account (user switched Telegram) — now refused with a message.
- [x] Staff "Table cleaned" button in the staff chat (clearing → completed) and guest thank-you message after a completed visit.
- [x] Mini App: the same site opened from the bot (`/<locale>?tgwa=1`, not a separate `/tg`). Auto sign-in via validated `initData` (`POST /api/auth/telegram/webapp`, CHIPS cookie for Telegram's iframe), one-tap confirm with `requestContact` (`src/lib/bookings/confirm-in-app.ts`), Back and main buttons, "Open Joyband" button on `/start` and the bot's menu button (`pnpm telegram:setup`). Website shows "Open in Telegram".
- [ ] Decide staff sign-in: Telegram-only for pilot (current) vs. email magic link for hosts without Telegram.

## Phase 3 — Guest site

- [x] Home / discovery, restaurant page, booking widget, "Confirm in Telegram" screen with countdown and polling.
- [x] `/me`: sign in with Telegram, upcoming/past bookings, cancel.
- [x] SEO: metadata, hreflang, JSON-LD, sitemap, robots.
- [x] Privacy and terms pages (uz, ru).
- [ ] Owner: fill company name/address/email in `src/content/legal/entity.ts`; lawyer + native-speaker review.
- [x] Rate limit on draft creation (5 / IP / 10 min, `src/lib/rate-limit.ts`).
- [x] Rate limits on `/api/auth/telegram/start` (10 / IP / 10 min) and `/status` (120 / IP / min) via `src/lib/rate-limit.ts`.
- [x] "Change" on the confirm screen releases the old draft (`DELETE /api/bookings/[id]/status` + `releaseBookingDraft` in `src/lib/bookings/draft.ts`).
- [x] Unknown restaurant slug returns HTTP 404 (moved `notFound()` outside `<Suspense>` in `src/app/[locale]/r/[slug]/page.tsx` + localized `not-found.tsx`).
- [x] Per-locale perk fields (`LocalizedPerk` in `branches.perks`, `localizePerk` with legacy fallback, demo seed updated).
- [x] Restaurant photos: upload to Neon S3 (private bucket, presigned PUT, `/api/media` proxy) from `/platform` and `/admin` settings (cover, gallery with order, menu image, logo); cover + gallery on restaurant page, cover thumbnails on home. Owner/manager branch profile editing in `/admin` settings. Later: sweep orphaned uploads.
- [x] City page (`/[locale]/[city]` with SEO metadata, sitemap, localized city names and city-filtered discovery; `src/app/[locale]/[city]/page.tsx`).
- [x] `.ics` "add to calendar" on the booking done screen and `/me` (`src/lib/bookings/ics.ts`, `AddToCalendarLink.tsx`).
- [x] "Call to book" visible up front on the restaurant page for guests without Telegram (`BookingWidget.tsx`).
- [x] New UI for guest site, staff app and platform with own 3D objects (`docs/DESIGN.md`, `design/3d`, branch `frontend`). Supersedes the look of `prototype/`; flows are unchanged.
- [x] Home page motion: steam over the plov, message popping out of the phone (`design/motion`).
- [x] Real restaurants from open data, by phone (`listings` table, `src/lib/listings`, `data/README.md`), with counted "Show number", Copy and Call (`listing_events`, `/platform/interest`).
- [x] Live statistics for partners and juries: `/platform/stats`, anonymous visits (`site_visits`) and the source of every booking (`bookings.came_from`).
- [x] Featured partners shelf + "Партнёр" badge, "by request" note on concierge cards, near-me sort (rounded position in a short cookie), partners-only chip, and varied placeholder art (`src/lib/restaurants/ranking.ts`, `geo.ts`, `FeaturedRail.tsx`, `QuickFilters.tsx`).
- [x] Mood chips on the home page (shown at 3+ places) and bulk mood tagging in `/platform/moods` (`src/lib/restaurants/moods.ts`, `src/lib/platform/mood-tags.ts`).
- [ ] Team: tag the top 50–80 places in `/platform/moods` so date night, family, live music and other mood chips appear.
- [ ] Button in `/platform` to hide a place from the phone list or turn it into a bookable restaurant (for now: `listings.is_visible` in the database, then create it in `/platform`).
- [x] E2E (Playwright, `pnpm e2e`, dedicated Neon `e2e` branch, fake Telegram): home, booking manual + auto-confirm, cancel in bot, staff accept, 404s. Runs in CI when `E2E_DATABASE_URL` secret is set.
- [x] Frictionless booking UX, approved ticket pass, and active booking reminder widget: auto-session claim on Telegram booking confirm (`src/app/api/bookings/[id]/status/route.ts`), 1-tap booking for verified web/Mini App guests + pre-filled name + instant Telegram handoff (`BookingWidget.tsx`, `DetailsForm.tsx`), live `requested` → `confirmed` ticket pass (`BookingTicket.tsx`, `DraftOutcome.tsx`, `MyBookings.tsx`), home reminder banner (`ActiveBookingBanner.tsx`), and "Open ticket" Mini App button on guest Telegram notifications (`templates.ts`).

## Phase 4 — Staff app (`/admin`)

- [x] Sign-in gate, branch picker, floor screen (zones, table states, timeline, slide-in panel).
- [x] Actions: confirm/decline, seat, clearing, complete, cancel, no-show, move table, walk-in, phone booking, notes.
- [x] Bookings list, guests, settings (booking rules, hours, zones/tables CRUD).
- [ ] Owner test of the floor screen on a tablet; fix findings.
- [x] Floor map with x/y table positions (`src/components/admin/floor/FloorMap.tsx` renders 0–1000 grid coords; `TableForm.tsx` edits x/y/w/h).
- [x] Sound/toast on new request (`alert-sound.ts` + `FloorScreen.tsx`); "Change time" (`reschedule.ts` + `ReschedulePicker.tsx`) and "Send reminder" (`send-reminder.ts`) actions; live stats on branch picker (`loadBranchPickerStats` in `/admin`).
- [ ] Overview/reports screen (prototype).
- [x] Tokens: Telegram blue (`--color-telegram`, `--color-telegram-hover`) and stronger border (`--color-hairline-strong`) in `src/app/globals.css`, used in admin UI.
- [x] Staff invites: owner adds a manager/host (`staff_invites` migration `0002`, `src/lib/auth/staff-invites.ts`, Telegram `/start invite_…` bot flow, owner Team section in `/admin/b/[branchSlug]/settings`).
- [x] Branch profile + perks editor for owners in `/admin` settings (`src/components/admin/settings/profile/ProfileForm.tsx`, commit `8410668`).

## Phase 5 — Pilot launch

- [x] Platform admin `/platform`: restaurants, branches (all listing fields, hours, rules, perks), zones/tables batch setup, publish/unpublish, delete restaurant/branch (blocked when active bookings exist), owner invite via Telegram, members, pre-sign-in locale cookie (`path: "/"`).
- [x] Platform bookings inbox (`/platform/bookings`): central incoming bookings queue across all restaurants with one-click confirm/decline/cancel, pending badge in `PlatformHeader`, and instant guest Telegram notification (`src/app/platform/bookings/page.tsx`, `src/lib/platform/booking-queries.ts`, `src/lib/platform/actions/bookings.ts`).
- [x] Bookable Tashkent directory (`booking_via = 'joyband'`): migration `drizzle/0007_request_bookings.sql`, OSM hours parser (`src/lib/osm-hours.ts`), `pnpm listings:promote` (`scripts/promote-listings.ts`, 484 places promoted), paginated discovery with bilingual search, hidden guessed hours, and restaurant phone shown on concierge Telegram alerts & `/platform/bookings`.
- [x] Dual-group Telegram routing + 1-click restaurant group connect (`startgroup=grp_<token>`): migration `drizzle/0008_staff_chat_group_connect.sql` (`branches.staff_chat_title`, `telegram_link_tokens.branch_id`), dual-group alerts with backup Confirm/Decline in `TELEGRAM_STAFF_CHAT_ID` (`transition.ts`, `finalize-draft.ts`, `authorize.ts`), `/start grp_<token>` auto-switching `booking_via` to `'restaurant'` + platform-admin `/chatid` (`handlers/group-connect.ts`), and 1-click connect/test/disconnect + handled-via visibility in `/admin` settings and `/platform`.
- [ ] Onboard 1–3 pilot restaurants (owner provides: branches, zones, tables, hours, photos, phone, staff Telegram group). Consider the scraped list on GitHub branch `data` (`data/tashkent_restaurants.*`) for the directory.
- [ ] Set `SHOW_DEMO=false` in production once real restaurants are live.
- [ ] Staff training: one-page guide for hosts (uz/ru).
- [ ] Launch checklist: Lighthouse on home + restaurant page, a11y check, backups (Neon PITR) verified, on-call contact.

## Later (not MVP)

- English locale, deposits/payments, reviews, POS integrations, data localisation in Uzbekistan (DB moves by changing `DATABASE_URL`).
