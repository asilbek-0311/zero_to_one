# Changelog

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
