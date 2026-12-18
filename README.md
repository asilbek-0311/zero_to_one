# Joyband

Restaurant table booking for Tashkent. Guests browse without an account and confirm bookings in Telegram; restaurant staff run the floor in `/admin`.

**Taking over? Start with [docs/ROADMAP.md](docs/ROADMAP.md)**: what is done, what is next, and how to claim and tick items.

| Doc | What |
|---|---|
| [docs/ROADMAP.md](docs/ROADMAP.md) | Checklist of all work, by phase |
| [docs/SPEC-MVP.md](docs/SPEC-MVP.md) | MVP decisions (wins over SPEC.md) |
| [docs/SPEC.md](docs/SPEC.md) | Full product spec |
| [docs/prototype/](docs/prototype/) | Agreed guest and host app designs |
| [CHANGELOG.md](CHANGELOG.md) | What shipped |
| [AGENTS.md](AGENTS.md) | Rules for coding agents |

## Stack

Next.js 16.5 (App Router, Cache Components) · React 19 · Tailwind v4 · next-intl (uz, ru) · Drizzle ORM + node-postgres on Neon Postgres · Telegram Bot API · Vitest · Vercel.

## Setup

Requirements: Node 22+ (CI uses 24), pnpm 10.

```bash
pnpm install
cp .env.example .env    # ask the owner for values; never commit .env
pnpm db:migrate         # apply migrations to DATABASE_URL_UNPOOLED
pnpm db:seed            # demo restaurants (fictional, is_demo)
pnpm dev
```

## Commands

| Command | Does |
|---|---|
| `pnpm dev` / `pnpm build` | Run / build |
| `pnpm lint` · `pnpm typecheck` | Checks (CI runs both) |
| `pnpm test` | Unit tests |
| `pnpm test:db` | DB tests against `TEST_DATABASE_URL` (Neon `test` branch; wipes it; refuses to run against the main DB) |
| `pnpm db:generate` | New migration from schema changes (`src/db/schema/`) |
| `pnpm db:migrate` | Apply migrations |
| `pnpm db:seed` | Reload demo data |

## Deploy

Push or merge to `main` → Vercel builds and deploys production (`vercel-build` runs migrations first). Production: https://joyband.vercel.app (moving to https://joyband.uz).

Environment variables live in Vercel (Production) and in `.env` locally; the list is in `.env.example`. GitHub Actions secrets: `APP_URL`, `CRON_SECRET`, `TEST_DATABASE_URL`.

## Rules

- No secrets in the repo, logs or chat. Personal data (names, phones) stays in Postgres, never in logs or URLs.
- Double booking is prevented in the database (exclusion constraint); don't work around it.
- Booking status changes go through `transitionBooking` (state machine + events + notifications).
- Every permission check uses the branch loaded from the DB, never ids from the client alone.
