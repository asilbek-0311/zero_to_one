# Joyband: Product and Technical Spec (v1)

Joyband is a restaurant discovery and table booking platform for Uzbekistan. Guests find restaurants and book tables on joyband.uz and inside a Telegram Mini App. Restaurants manage bookings, tables and guests in an admin panel built for a tablet at the host stand.

Read this whole file before writing code. Build in the order of the milestones at the end. When something here is unclear, choose the simplest option and leave a `TODO(spec):` comment.

---

## 1. Goals for v1

1. A public site where guests browse restaurants, open each restaurant's own page and book a table.
2. The same experience inside Telegram as a Mini App, with sign-in through Telegram.
3. A restaurant admin panel: booking requests, a live floor plan, table states, guests and settings.
4. Roles: platform admin, restaurant owner, manager, host. One owner can have several restaurants and branches.
5. Good SEO for restaurant pages in Uzbek, Russian and English.

Not in v1: online payments and deposits, iiko integration, reviews, delivery. Leave clean extension points for payments and iiko (section 11).

---

## 2. Stack

| Area | Choice |
| --- | --- |
| Framework | Next.js 15, App Router, TypeScript, React Server Components, Server Actions |
| Styling | Tailwind CSS v4 and shadcn/ui |
| Database | Neon Postgres, Drizzle ORM and drizzle-kit migrations; use the Neon serverless driver |
| Auth | Auth.js (NextAuth v5): Telegram sign-in for guests and staff, email magic link as a fallback for staff |
| Images | Vercel Blob for restaurant photos and menu PDFs; `next/image` everywhere |
| i18n | next-intl with locales `uz` (default), `ru`, `en`, and locale-prefixed URLs |
| Telegram | grammY bot behind a webhook route; `@telegram-apps/sdk` in the Mini App |
| Validation | Zod for every input |
| Maps | Static map image plus "Open in Yandex Maps" and "Open in Google Maps" links. No map SDK in v1 |
| Email | Resend, used only for staff magic links |
| Analytics and errors | PostHog and Sentry, added in milestone 5 |
| Deploy | Vercel. Production domain `joyband.uz`; Neon preview branches for Vercel preview deployments |
| Tests | Vitest for availability logic, Playwright for the booking flow |

Timezone is always `Asia/Tashkent`. Store timestamps as `timestamptz`. Currency is UZS, shown with spaces between thousands (`250 000 so'm`).

---

## 3. Users and roles

| Role | Where they work | Can do |
| --- | --- | --- |
| Guest | Website, Telegram Mini App | Browse, book, see and cancel own bookings, save restaurants |
| Host | Admin, one or more branches | Floor plan, accept and decline requests, seat guests, walk-ins, free tables, see guest notes |
| Manager | Admin, one or more branches | Everything a host can do, plus guests' spend history, reports, branch settings, floor plan editor |
| Owner | Admin, all branches of their restaurants | Everything, plus team and permissions, and an overview of all branches |
| Platform admin | `/platform` | Create restaurants, invite owners, publish and unpublish, edit any content |

Check permissions on the server in every Server Action and route handler. Never rely on the UI hiding buttons. Put the checks in one module: `lib/auth/permissions.ts`.

The owner can turn single permissions on or off for the Manager and Host roles per restaurant. Store this as a JSON column on `restaurants` with a typed default: `seeSpend`, `reports`, `editFloor`, `manageTeam`, `deposits`.

---

## 4. Data model

Write it in Drizzle. Every table has `id uuid default gen_random_uuid()`, `created_at` and `updated_at`.

```
users            id, name, phone (unique, nullable), email (unique, nullable),
                 telegram_id (bigint unique, nullable), telegram_username, locale, avatar_url,
                 is_platform_admin bool

restaurants      id, name, slug (unique), logo_url, description_{uz,ru,en},
                 permissions jsonb, status ('draft'|'published'|'hidden')
                 -- a brand; it has one or more branches

branches         id, restaurant_id, name, slug (unique, used in URLs), city, district,
                 address_{uz,ru,en}, lat, lng, phone, instagram, telegram,
                 cuisines text[], features text[], occasions text[],
                 price_level smallint (1-4), avg_bill_uzs int,
                 hours jsonb  -- {mon:[{open:"12:00",close:"23:30"}], ...}
                 photos text[], cover_url, menu_url,
                 about_{uz,ru,en}, dress_code, perks jsonb  -- {anniversary:"Dessert with a candle"}
                 booking_settings jsonb  -- see 6.1
                 rating numeric(2,1) nullable, status

memberships      id, user_id, restaurant_id, branch_ids uuid[] (empty = all branches),
                 role ('owner'|'manager'|'host'), status ('invited'|'active'|'disabled')

zones            id, branch_id, name, sort  -- "Main hall", "Terrace", "VIP room"

tables           id, branch_id, zone_id, label ("4", "V1"), seats_min, seats_max,
                 shape ('round'|'rect'), x, y, w, h  -- in floor-plan units (0-1000 grid)
                 is_active

guests           id, branch_id nullable, restaurant_id, user_id nullable,
                 name, phone, telegram_id, tags text[], notes, allergies,
                 visits int, last_visit_at, total_spend_uzs bigint
                 -- one row per guest per restaurant (restaurant CRM)

bookings         id, branch_id, guest_id, table_id nullable, party_size,
                 starts_at timestamptz, ends_at timestamptz,
                 status ('requested'|'confirmed'|'declined'|'seated'|'clearing'
                         |'completed'|'cancelled'|'no_show'),
                 source ('web'|'telegram'|'phone'|'walk_in'|'instagram'),
                 occasion, note, guest_confirmed bool,
                 seated_at, paid_at, cleared_at, cancelled_by,
                 created_by_user_id

booking_events   id, booking_id, type, from_status, to_status, actor_user_id, meta jsonb
                 -- audit trail of every change

events           id, branch_id, title_{uz,ru,en}, kind ('music'|'show'|'tasting'|'other'),
                 starts_at, ends_at, cover_url, note  -- live shows, shown on home page

saved_restaurants user_id, branch_id
notifications    id, user_id, channel ('telegram'|'email'|'sms'), payload jsonb, sent_at, error
```

Preventing double booking:

- Enable `btree_gist` on Neon.
- Add an exclusion constraint on `bookings`: no two rows with the same `table_id` and an overlapping `tstzrange(starts_at, ends_at)`, where status is in `('confirmed','seated','clearing')`.
- Do every booking write in one transaction.

---

## 5. Public site and Telegram Mini App

One set of pages serves both. When the page is opened inside Telegram (`window.Telegram.WebApp` present), use the Mini App layout: no site header, Telegram theme colours, `BackButton` and `MainButton`. Mobile-first; the desktop layout centres the content at max 1200px.

### 5.1 Routes

| Route | Page |
| --- | --- |
| `/[locale]` | Home: discovery |
| `/[locale]/[city]` | City page, for example `/ru/tashkent` |
| `/[locale]/[city]/[filter]` | SEO landing pages: `/ru/tashkent/italian`, `/uz/tashkent/terrace`, `/en/tashkent/live-music` |
| `/[locale]/r/[branchSlug]` | Restaurant page |
| `/[locale]/r/[branchSlug]/book` | Booking flow (also opens as a sheet from the restaurant page) |
| `/[locale]/live` | Live shows and events |
| `/[locale]/me` | My bookings, saved places, profile |
| `/[locale]/for-restaurants` | Landing page for restaurant owners with a contact form |
| `/tg` | Mini App entry: validates Telegram data, signs in, redirects to home in the user's language |

### 5.2 Home (discovery)

Top to bottom:

1. Search: restaurant, cuisine, dish or district.
2. "When and who" bar: date, time, party size. Every list below uses it to show free time slots.
3. Occasion chips: Anniversary, Birthday, Date night, Family, Business, Friends.
4. "Live tonight": horizontal cards from `events`.
5. Cuisine tiles: Uzbek, Steak and grill, Pan-Asian, Mediterranean, Georgian, Italian, and others.
6. Collections: Romantic evenings, Celebrate with a group, Terraces and rooftops, Open late.
7. Restaurant list: cover photo, name, cuisine, district, price level, rating, the next 3 free time slots, the perk for the chosen occasion, and a "Live tonight" badge.
8. Filter sheet: cuisine, occasion, features, price, "only places with a free table".

Places with free tables at the chosen time come first. Store filters in the URL query so links can be shared.

### 5.3 Restaurant page

Every branch has its own page. This is the main SEO page.

- Photo gallery and cover, name, cuisine, district, price, rating, open now or closed.
- Quick time slots for the chosen date and party size, then a "Book a table" button.
- Perks by occasion.
- Upcoming live events.
- About, features, dress code, average bill.
- Menu: PDF or image link in v1.
- Address with a static map and Yandex Maps and Google Maps links; phone, Instagram and Telegram links.
- Other branches of the same restaurant.
- JSON-LD `Restaurant` schema, Open Graph image built from the cover, `hreflang` links between locales.

### 5.4 Booking flow

1. Date, time and party size. Disable full times.
2. Table choice (optional): a simplified floor plan showing free tables that fit the party. "Any table" is the default.
3. Details: name, phone, occasion, note. In Telegram, pre-fill the name and ask for the phone with `requestContact`.
4. Confirm. Create the booking with status `requested`, or `confirmed` if the branch has auto-confirm on (6.1).
5. Done screen: summary, add to calendar (.ics), directions. Send a Telegram message to the guest.

Guests sign in only at step 3: with Telegram in the Mini App, or with Telegram Login on the website. Phone OTP by SMS comes later (section 12).

Guests can cancel from `/me` up to the branch's cancellation cutoff.

---

## 6. Restaurant admin

Route group `/admin`. Built for a 1194×834 landscape tablet; it must also work on a laptop and on a phone, in one column. Light theme only.

### 6.1 Branch booking settings (`booking_settings` jsonb)

```
{ autoConfirm: false, slotMinutes: 30, durationByParty: {"1-2":120,"3-6":120,"7+":150},
  bufferMinutes: 10, minNoticeMinutes: 60, maxDaysAhead: 30, maxPartyOnline: 10,
  cancelCutoffMinutes: 120, holdMinutes: 15, clearingMinutes: 10,
  walkInMinMinutes: 45 }
```

### 6.2 Screens

| Route | Screen |
| --- | --- |
| `/admin/login` | Telegram Login or email magic link |
| `/admin` | Choose a restaurant and branch; skipped when the user has only one branch |
| `/admin/overview` | Owner: all branches tonight (guests, seated, free tables, requests waiting, late guests) |
| `/admin/[branch]/floor` | Main screen (6.3) |
| `/admin/[branch]/bookings` | Bookings by day, search, "+ Booking" for phone bookings |
| `/admin/[branch]/guests` | Guest list, tags, notes, allergies, visits; spend only with permission |
| `/admin/[branch]/settings` | Branch profile, photos, hours, booking settings, perks, events |
| `/admin/[branch]/floor-editor` | Drag-and-drop zones and tables |
| `/admin/[restaurant]/team` | Staff, invites, role permissions |
| `/admin/[restaurant]/reports` | Covers, bookings by source, no-show rate, busiest days |
| `/platform` | Platform admin: restaurants, owners, publish status |

### 6.3 Floor screen (the host's main screen)

The design is already agreed in the prototype ("Host app v2"). Match it.

- **Top bar:** branch switcher, Floor, Bookings and Guests links, clock, "+ Booking", "+ Walk-in", account menu.
- **Left column (320px):** new online requests at the top with Accept (shows the suggested table), Change and ×. Below them a two-tab list: "Coming in" (upcoming, sorted by time; late guests marked) and "Going out" (seated guests, sorted by expected end time).
- **Centre:** zone tabs and the floor plan. Each table shows its number, guest first name, and "at 19:50", "leaves ~21:30" or "until 21:00". Colours: free = white with grey border, arriving = amber, seated = green, clearing = blue, late = red. Always show the status as a word too.
- **Slide-in panel on the right**, only when something is tapped:
  - A booking: guest, tags, allergies and notes highlighted, visits, then one big main action (Seat now / Guests left) and secondary actions (Move table, Change time, Send reminder, No-show).
  - A free table: free until when, and "How many guests?" buttons to seat a walk-in.
  - "Move table" mode: the floor marks the tables that fit; tap one to move.
- **Live updates:** poll every 10 seconds in v1, or use Server-Sent Events. New requests make a short sound and a toast.

### 6.4 Freeing tables without searching for the guest

Table state machine:

```
requested -> confirmed -> seated -> clearing -> completed
                      \-> no_show      (host action, or suggested 15 min after start)
requested -> declined
confirmed -> cancelled
```

- **Seated → clearing:** host taps "Guests left" on the table, or the waiter taps "Table cleaned" in the Telegram staff bot. Later, a closed bill in iiko does this automatically (11.2).
- **Clearing → completed:** happens on its own after `clearingMinutes`, or when anyone taps the table. The table is then free.
- **Overdue:** a seated booking past `ends_at + 15 min` turns red in "Going out" so the host can check it.
- **End of day:** a Vercel Cron job at 04:00 Tashkent closes anything still `seated` or `clearing`, and marks unconfirmed past bookings `no_show`.

### 6.5 Availability

Put this in `lib/availability.ts` and test it with Vitest.

- `getSlots(branchId, date, party)` returns times within opening hours, every `slotMinutes`, that have at least one fitting free table.
- A table fits when `seats_min <= party <= seats_max`, it is active, and no blocking booking overlaps `[start, start + duration + buffer)`.
- `suggestTable()` picks the smallest fitting table.
- Hosts can override: put a booking at any table, even outside these rules. Show a warning instead of blocking.

---

## 7. Telegram

- One bot, for example `@JoybandBot`, with a webhook at `/api/telegram/webhook` and its secret token checked on every call.
- The Mini App opens at `https://joyband.uz/tg`. Configure the menu button and a "Find a table" button.
- Validate `initData` with HMAC on the server (the official Telegram method) before creating a session. Reject data older than 24 hours.
- Messages to guests: booking received, confirmed or declined with alternative times, reminder 3 hours before with "Keep" and "Cancel" buttons, and a thank-you after the visit.
- Messages to staff: a branch group chat or individual hosts get new requests with Accept and Decline inline buttons; a waiter command or button marks a table cleaned.
- Send everything through a `notifications` queue table, with a retry route run by Vercel Cron.

---

## 8. Design

Match the prototype's look.

- Font: Inter for everything, with `font-variant-numeric: tabular-nums` for times and prices.
- Colours: background `#F7F6F2`, cards `#FFFFFF`, borders `#E6E3DA`, text `#1C2421`, muted text `#6B736F`, primary green `#14513E`, success `#2F6E55` on `#E8F2EC`, warning `#8A6A2E` on `#FBF3E0`, danger `#A33A2F` on `#FBEAE7`.
- Radius 12–16px; touch targets at least 44px; no dark full-screen panels in the admin.
- Guest app: photo-led cards and big tappable slot chips. Admin: calm, dense and readable at arm's length.
- Accessibility: real buttons and labels, visible focus, text contrast at least 4.5:1.

---

## 9. SEO

- Restaurant, city and filter pages are server-rendered with ISR (revalidate after an admin edit with `revalidateTag`).
- `generateMetadata` on every page, with title patterns such as `Saffron House — book a table in Tashkent | Joyband` translated per locale.
- `sitemap.xml` with all published branches × locales; `robots.txt`; canonical URLs; `hreflang`.
- JSON-LD: `Restaurant` (address, geo, servesCuisine, priceRange, openingHours, acceptsReservations) and `Event` for live shows.
- Clean slugs, Latin script: `/ru/r/saffron-house-mirabad`.
- Uzbek copy uses Latin script.
- Target keywords in page copy: "restoran bron qilish", "stol band qilish Toshkent", "бронирование столика Ташкент", "рестораны Ташкента с живой музыкой".

---

## 10. Seed data

Write `db/seed.ts` with clearly fictional demo content, so nobody mistakes it for real partner restaurants:

- 2 restaurants with 4 branches in total (one with 3 branches), plus 6 single-branch restaurants. Mix cuisines and districts of Tashkent, plus one branch in Samarkand.
- Each branch: 3 zones and 10–16 tables, a week of hours, perks, 2–4 photos (placeholder images in `/public/seed`), one or two live events in the next 7 days.
- 3 demo staff users: owner, manager, host. 40 bookings across today and the next 7 days in every status.
- A clear "Demo" flag on each seeded restaurant, hidden from the public site when `SHOW_DEMO=false`.

Real restaurants are added later by the platform admin, after they agree to be listed. A Google Sheet scraped from Afisha.uz exists for sales outreach. Do not import it as public listings.

---

## 11. Extension points (design for them now, build later)

### 11.1 Payments

Leave a `payments` table and a `PaymentProvider` interface (`createDeposit`, `refund`, `webhook`) for Click and Payme deposits. No payments UI in v1.

### 11.2 iiko

Leave an `integrations` table per branch (`provider`, `credentials` encrypted, `table_mapping`) and an `IikoClient` interface. Later: map Joyband tables to iiko tables, receive "bill closed" to move a booking to `clearing`, and read bill totals into `guests.total_spend_uzs`.

---

## 12. Later (not v1)

Phone OTP by SMS through a local Uzbek provider; deposits; waitlist with SMS; reviews; guest loyalty; reports export; native apps.

---

## 13. Security and data

- Personal data stays in Postgres only; never in logs or URLs.
- Rate limit booking and login routes (Upstash Ratelimit or a Postgres counter).
- Every admin query is scoped by the user's memberships; add tests for cross-restaurant access.
- Add a privacy policy and terms page in all three languages before launch.
- **Check before launch:** Uzbekistan's personal data law requires citizens' personal data to be stored on servers inside Uzbekistan. Neon and Vercel are hosted abroad. Get legal advice; build the database layer so it can move to a Postgres server in Uzbekistan without code changes.

---

## 14. Environment variables

```
DATABASE_URL              # Neon pooled
DATABASE_URL_UNPOOLED     # Neon direct, for migrations
AUTH_SECRET
AUTH_URL=https://joyband.uz
TELEGRAM_BOT_TOKEN
TELEGRAM_BOT_USERNAME
TELEGRAM_WEBHOOK_SECRET
RESEND_API_KEY
BLOB_READ_WRITE_TOKEN
CRON_SECRET
NEXT_PUBLIC_SITE_URL=https://joyband.uz
NEXT_PUBLIC_POSTHOG_KEY
SENTRY_DSN
SHOW_DEMO=true
```

Provide `.env.example` with these names and no values.

---

## 15. Domain and deploy

- Add `joyband.uz` and `www.joyband.uz` to the Vercel project. At the .uz DNS provider, point the apex with an A record to Vercel's IP and `www` with a CNAME, as the Vercel dashboard shows. Redirect `www` to the apex.
- Production branch `main`; every pull request gets a Vercel preview with its own Neon branch.
- Run migrations in the build step with `drizzle-kit migrate` against `DATABASE_URL_UNPOOLED`.

---

## 16. Milestones

| # | Milestone | Done when |
| --- | --- | --- |
| 1 | Project setup | Next.js app on Vercel at joyband.uz, Neon connected, Drizzle schema and migrations, seed script, i18n, design tokens, CI with lint and type-check |
| 2 | Public discovery | Home, filters, city and filter pages, restaurant pages with SEO metadata, sitemap and JSON-LD; Lighthouse SEO 95+ and mobile performance 85+ |
| 3 | Booking | Availability engine with tests, booking flow, Telegram sign-in, My bookings, cancel; double booking impossible under concurrent requests (test it) |
| 4 | Telegram Mini App and bot | `/tg` entry with validated sign-in, Mini App layout, guest messages, staff Accept and Decline buttons |
| 5 | Restaurant admin | Login, branch picker, floor screen, slide-in panel, walk-ins, move table, clearing flow, bookings list, guests, settings, floor editor |
| 6 | Owners and team | Overview of all branches, team invites, role permissions enforced on the server, reports, PostHog and Sentry |
| 7 | Launch prep | Privacy and terms pages, demo flag off, first real restaurants onboarded by the platform admin |

Each milestone ends with: tests passing, type-check clean, a Vercel preview link, and a short note in `CHANGELOG.md`.
