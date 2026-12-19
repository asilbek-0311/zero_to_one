# Joyband MVP: Decisions and Changes to SPEC.md

Decided 2026-12-18. This file overrides SPEC.md where they differ. Everything not mentioned here follows SPEC.md.

Goal: 1–3 real pilot restaurants using Joyband daily, with guests booking on the web and in Telegram.

---

## 1. Scope

### In the MVP

- **Public:** home (search, "when and who" bar, cuisine and occasion chips, restaurant list with free slots, filters in the URL), city page, restaurant page with SEO (metadata, JSON-LD, sitemap, hreflang), booking flow, `/me`.
- **Telegram:** Mini App (the same site, opened from the bot with `?tgwa=1`), bot webhook, guest messages (received, confirmed or declined, reminder 3 hours before with Keep and Cancel, thank-you), staff group with Accept and Decline buttons, "Table cleaned" button.
- **Admin:** login, branch picker, floor screen (SPEC 6.3), slide-in panel, walk-ins, move table, clearing flow, bookings list with phone bookings, guests (notes, tags, allergies, visits), branch settings (profile, photos, hours, booking settings, perks).
- **Floor plan setup:** a simple form (zone, label, seats, shape, x, y). Drag-and-drop comes later.
- **Platform admin** (`/platform`): create restaurant, branch and tables, invite owner, publish and unpublish.
- **Roles:** owner, manager, host, platform admin. Checked on the server in `lib/auth/permissions.ts`, with tests for access across restaurants.

### Later (after the pilot)

SEO filter landing pages (`/[city]/[filter]`), collections, live events and `/live`, owner overview across branches, reports, drag-and-drop floor editor, per-role permission toggles (use fixed role defaults for now), PostHog and Sentry, English copy.

---

## 2. Guest identity: confirm in Telegram

Replaces SPEC 5.4 step 3 and the Telegram Login widget.

1. The guest browses and picks date, time, party and table **without signing in**.
2. Details step: name, occasion, note. No phone field on the web.
3. **"Confirm in Telegram"** creates a `booking_drafts` row (token, slot, table, details, `expires_at = now + 15 min`) and **holds the table** for 15 minutes. It then opens `https://t.me/<bot>?start=bk_<token>`.
4. The bot receives `/start bk_<token>` and asks the guest to share their contact with `request_contact`. **Accept the contact only if its `user_id` equals the sender's ID**, so nobody can submit someone else's phone.
5. The server finds or creates the `users` row (telegram_id, verified phone) and the restaurant's `guests` row (unique on restaurant and phone). It turns the draft into a booking with status `requested`, or `confirmed` when the branch has auto-confirm on. Then it notifies the staff group.
6. The web page polls the draft token and shows the Done screen when the booking exists.
7. **In the Mini App** the guest is already signed in through validated `initData`. Steps 3–4 become one tap; ask for the phone with `requestContact` only if it is not on file.
8. **Guests without Telegram** see "Call to book" with the restaurant's phone. Hosts add those as phone bookings in the admin.
9. Expired drafts release their hold. A cron job deletes them.
10. **`/me` requires Telegram sign-in:** in the Mini App automatically, on the web through the bot deep link `start=login_<token>`, using the same flow. Guests cancel from `/me` or with the Cancel button in the reminder.

**Anti-abuse:** every booking has a verified Telegram account and phone. Also rate-limit draft creation by IP (Postgres counter), allow at most 3 active future bookings per guest per branch, and put a honeypot field on the details form.

---

## 3. Fixes to the spec

| # | Problem in docs/SPEC.md | Fix |
| --- | --- | --- |
| F1 | `/admin/[branch]/*`, `/admin/[restaurant]/*`, `/admin/overview` and `/admin/login` clash at the same route level | Use `/admin/b/[branchSlug]/…` and `/admin/r/[restaurantSlug]/…`; keep static routes such as `/admin/login` |
| F2 | "Any table" `requested` bookings block no table, so the last table can be oversold | Always assign a table when a booking or draft is created (`suggestTable`). The exclusion constraint covers `requested`, `confirmed`, `seated` and `clearing`, and drafts hold their table |
| F3 | The constraint uses `[starts_at, ends_at)`, but availability adds the buffer | Add a generated column `block_range = tstzrange(starts_at, ends_at + buffer)`, and use it in both the constraint and availability |
| F4 | `holdMinutes` is never defined | It is the draft hold time (15 minutes, see section 2) |
| F5 | Guest CRM rows can repeat | Unique index on `guests(restaurant_id, phone)` |
| F6 | Late and no-show are unclear | A booking is "late" at `starts_at + 1 min` while confirmed. At `+15 min` the host gets a **suggested** no-show; it is never automatic. The 04:00 cron marks still-confirmed past bookings `no_show` |
| F7 | Hosts can override rules (SPEC 6.5), but the database constraint blocks overlaps | Overrides may ignore notice time, hours and seat limits, but **never a table overlap**. A real overlap means moving the other booking first |

---

## 4. Infrastructure

| Item | Status | MVP choice |
| --- | --- | --- |
| Domain `joyband.uz` | Ready | As in SPEC 15 |
| Neon | Ready | Pooled serverless driver for the app. All queries go through `db/client.ts` so a Postgres server in Uzbekistan can replace it by changing `DATABASE_URL` and the driver in one file |
| Telegram bot | Ready | Webhook at `/api/telegram/webhook` with the secret token |
| Vercel | **Not set up** | Hobby plan. Frequent jobs (notifications every minute; reminders, drafts and auto-complete of clearing every 5 minutes) run from a **GitHub Actions cron** that calls `/api/cron/*` with `CRON_SECRET`. The daily 04:00 job uses Vercel Cron |
| Resend | — | Staff magic link only. Optional: staff can sign in with Telegram |
| Vercel Blob | — | Restaurant photos |

**Risks to resolve before the pilot:**

- Vercel's Hobby plan does not allow commercial use. Move to Pro before real restaurants go live.
- Uzbekistan's personal data law: get legal advice in parallel (SPEC 13).
- GitHub Actions cron can run several minutes late, so jobs must not depend on exact timing.

---

## 5. Locales

Set up `uz` (default, Latin script), `ru` and `en`. Ship Uzbek and Russian copy; English pages fall back to Russian and are left out of the sitemap and `hreflang` until translated.

---

## 6. Inputs still needed from the owner

- [x] The "Host app v2" prototype — in `docs/prototype/`.
- [ ] Pilot restaurants: name, branches, zones, tables (label, seats, rough position), hours, photos, phone, and the staff Telegram group.
- [x] Bot username, token and staff chat id placed in env.
- [x] GitHub repository for CI and the cron workflow.

---

## 7. Build order

Live progress is tracked in [ROADMAP.md](ROADMAP.md).

1. **Setup:** Next.js 15, Tailwind v4, shadcn, next-intl (uz, ru, en), Drizzle schema with fixes F2, F3 and F5, `btree_gist` exclusion constraint, seed data, CI (lint, type-check, Vitest), `.env.example`.
2. **Availability and booking core** (TDD): `lib/availability.ts`, `suggestTable`, state machine, booking transaction, concurrency test against Neon branch.
3. **Telegram:** `initData` validation, bot with the draft-confirm flow, notifications queue, cron routes.
4. **Public pages:** home, city, restaurant page and SEO, booking flow UI, `/me`.
5. **Admin:** floor screen (after the prototype arrives), panel, walk-ins, clearing, bookings, guests, settings, table form.
6. **Platform admin, pilot onboarding,** privacy and terms pages (uz, ru), launch.

Each step ends with tests green, type-check clean, a preview deploy and a `CHANGELOG.md` entry.
