# Joyband roadmap

This is the single source of truth for what is done and what is next.
Specs: [SPEC-MVP.md](SPEC-MVP.md) (wins on conflict) and [SPEC.md](SPEC.md). Design: [prototype/](prototype/).

## How to use this file

1. Pick the first unchecked item in the lowest open phase (or one marked `next`). Items in one phase can usually run in parallel.
2. Put your name in the item (`— @you`) in a small PR or commit before starting, so two people (or agents) don't take the same item.
3. Work on a branch, open a PR to `main`. CI (lint, type-check, unit + DB tests) must be green.
4. In the same PR: tick the box, add a one-line note (what/where), update [CHANGELOG.md](../CHANGELOG.md).
5. Merge to `main` deploys production automatically (Vercel). Migrations run on deploy.
6. Found new work? Add an unchecked item to the right phase, with a one-line acceptance criterion.

Legend: `[x]` done · `[ ]` open · `(wip)` someone is on it · `(blocked: …)` waiting on something.

---

## Phase 0 — Infrastructure ✅

- [x] Repo, CI (`.github/workflows/ci.yml`), branch `main` is default.
- [x] Neon Postgres (main branch = production, `test` branch = DB tests). Neon S3 bucket for files.
- [x] Vercel project `joyband` connected to GitHub; production at https://joyband.vercel.app, `www.joyband.uz` attached.
- [x] Env vars on Vercel (production) and GitHub secrets (`APP_URL`, `CRON_SECRET`, `TEST_DATABASE_URL`).
- [x] Cron: `/api/cron/tick` every 5 min via GitHub Actions, `/api/cron/daily` via Vercel cron.
- [ ] Apex `joyband.uz` live after nameserver change; then set `AUTH_URL`, `NEXT_PUBLIC_SITE_URL` and GitHub `APP_URL` to `https://joyband.uz`, redeploy, re-run `pnpm telegram:setup https://joyband.uz`.
- [ ] Preview deployments: give Preview env its own Neon branch (never the production DB), so PR previews build.
- [ ] Error tracking (Sentry, `SENTRY_DSN`) and product analytics (PostHog, `NEXT_PUBLIC_POSTHOG_KEY`).
- [ ] Upgrade Vercel to Pro before paid/commercial use (Hobby is non-commercial).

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
- [x] Webhook registered (`pnpm telegram:setup https://joyband.vercel.app`), bot @joyband_uz_bot.
- [ ] Owner test with a real phone: book on site → confirm in bot → staff accept in group → guest notified.
- [ ] Notify staff (no buttons) about auto-confirmed bookings — now silent.
- [ ] Limit: max 3 active future bookings per guest per branch (SPEC-MVP).
- [ ] Auto-complete `clearing` bookings after `clearingMinutes` (SPEC-MVP §4) and close stale `seated` at 04:00 (SPEC §6).
- [ ] Consider grammY only if the bot grows (multi-step conversations, menus, Mini App); now raw Bot API in `src/lib/telegram/bot-api.ts`.
- [ ] Staff chat language: decide per branch (`branches.staff_locale`) — now defaults to uz.
- [ ] Decide: phone already on another account (user switched Telegram) — now refused with a message.

## Phase 3 — Guest site

- [x] Home / discovery, restaurant page, booking widget, "Confirm in Telegram" screen with countdown and polling.
- [x] `/me`: sign in with Telegram, upcoming/past bookings, cancel.
- [x] SEO: metadata, hreflang, JSON-LD, sitemap, robots.
- [x] Privacy and terms pages (uz, ru).
- [ ] Owner: fill company name/address/email in `src/content/legal/entity.ts`; lawyer + native-speaker review.
- [x] Rate limit on draft creation (5 / IP / 10 min, `src/lib/rate-limit.ts`).
- [ ] Rate limits on `/api/auth/telegram/start` and `/status`.
- [ ] "Change" on the confirm screen should release the old draft (now holds its table until expiry).
- [ ] Unknown restaurant slug returns HTTP 200 (noindex) — make it a real 404.
- [ ] Per-locale perk fields (seed stores "uz / ru" in one string).
- [ ] Restaurant photos, city page, "Live tonight", collections.
- [ ] E2E (Playwright): browse → pick slot → draft created → bot confirm simulated → booking `requested`.

## Phase 4 — Staff app (`/admin`)

- [x] Sign-in gate, branch picker, floor screen (zones, table states, timeline, slide-in panel).
- [x] Actions: confirm/decline, seat, clearing, complete, cancel, no-show, move table, walk-in, phone booking, notes.
- [x] Bookings list, guests, settings (booking rules, hours, zones/tables CRUD).
- [ ] Owner test of the floor screen on a tablet; fix findings.
- [ ] Floor map with x/y table positions (now a grid per zone).
- [ ] Sound/toast on new request; "Change time" and "Send reminder" actions; live stats on branch picker.
- [ ] Overview/reports screen (prototype).
- [ ] Tokens: Telegram blue and a stronger border in `globals.css` (admin hardcodes `#229ED9`).
- [ ] Staff invites: owner adds a manager/host (Telegram deep link `invite_…` → membership).
- [ ] Photos upload to Neon S3 (restaurant/branch images).

## Phase 5 — Pilot launch

- [ ] Platform admin `/platform`: create restaurant + branches, publish/unpublish (users with `is_platform_admin`).
- [ ] Onboard 1–3 pilot restaurants (owner provides: branches, zones, tables, hours, photos, phone, staff Telegram group). Consider the scraped list on GitHub branch `data` (`data/tashkent_restaurants.*`) for the directory.
- [ ] Set `SHOW_DEMO=false` in production once real restaurants are live.
- [ ] Staff training: one-page guide for hosts (uz/ru).
- [ ] Launch checklist: Lighthouse on home + restaurant page, a11y check, backups (Neon PITR) verified, on-call contact.

## Later (not MVP)

- English locale, deposits/payments, reviews, POS integrations, data localisation in Uzbekistan (DB moves by changing `DATABASE_URL`).
