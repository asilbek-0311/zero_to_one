# Joyband: setup and developer notes

Restaurant table booking for Tashkent. Guests browse without an account and confirm bookings in Telegram; restaurant staff run the floor in `/admin`.

**Taking over? Start with [ROADMAP.md](ROADMAP.md)**: what is done, what is next, and how to claim and tick items.

| Doc | What |
|---|---|
| [ROADMAP.md](ROADMAP.md) | Checklist of all work, by phase |
| [SPEC-MVP.md](SPEC-MVP.md) | MVP decisions (wins over SPEC.md) |
| [SPEC.md](SPEC.md) | Full product spec |
| [DESIGN.md](DESIGN.md) | UI rules: colours, type, shapes, logo, pictures |
| [prototype/](prototype/) | Agreed guest and host app flows |
| [CHANGELOG.md](../CHANGELOG.md) | What shipped |
| [AGENTS.md](../AGENTS.md) | Rules for coding agents |

## Stack

Next.js 16.5 (App Router, Cache Components) · React 19 · Tailwind v4 · next-intl (uz, ru) · Drizzle ORM + node-postgres on Neon Postgres · Telegram Bot API · Vitest · Docker on Hetzner.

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
| `pnpm e2e:install` · `pnpm e2e` | Playwright E2E for the guest booking flow ([E2E tests](#e2e-tests)) |
| `pnpm test:db` | DB tests against `TEST_DATABASE_URL` (Neon `test` branch; wipes it; refuses to run against the main DB) |
| `pnpm db:generate` | New migration from schema changes (`src/db/schema/`) |
| `pnpm db:migrate` | Apply migrations |
| `pnpm db:seed` | Reload demo data |

## E2E tests

Playwright drives the guest flow (browse, pick a slot, confirm in Telegram, staff accept) in Chromium (desktop and a 375x812 mobile project) against a production build of the app.

- **Database:** `E2E_DATABASE_URL` (Neon branch `e2e`, in `.env`). The suite refuses to run if it is unset or equals `DATABASE_URL`, `DATABASE_URL_UNPOOLED` or `TEST_DATABASE_URL`. Each run migrates the branch and reloads the demo seed.
- **Telegram:** the bot never leaves the machine. `TELEGRAM_API_BASE` points the Bot API client at a local fake (`e2e/fake-telegram.ts`) that records what the bot sends; the tests play Telegram by POSTing updates to `/api/telegram/webhook` with the secret header.
- **Run:** `pnpm e2e:install` once (downloads Chromium), then `pnpm e2e` (add `--project=chromium`, a file, or `--ui`). It builds and starts the app on free ports, so the first run takes a couple of minutes. Reports and traces land in `playwright-report/` and `test-results/` (git-ignored).
- **CI:** the `e2e` job runs when the `E2E_DATABASE_URL` repository secret is set.

## Deploy

Push or merge to `main` → CI → `.github/workflows/deploy.yml` migrates the database, builds the ARM image on GitHub, sends it to the Hetzner server over SSH and starts it. If the new container does not become healthy, the previous one is started again. Production: https://joyband.uz (www redirects to the apex). DNS stays at Vercel, the database and files at Neon.

**On the server** (`/opt/joyband`, user `deploy`), copied from `deploy/`:

- `docker-compose.yml`: the app, and `cron`, which calls `/api/cron/tick` every 5 minutes and `/api/cron/daily` at 04:00 Tashkent.
- `app.env`: production values of everything in `.env.example` that the app uses. `cron.env`: only `CRON_SECRET`. Both exist only on the server, mode 600. After editing: `./deploy.sh "$(cat current-tag)"`.
- Logs: `docker logs -f joyband-joyband-app-1`. Rollback: `docker image ls joyband-app`, then `./deploy.sh <tag>` (migrations are not undone).

**HTTPS:** the server is shared with the cofficted project, whose Caddy owns ports 80 and 443. It imports `deploy/joyband.caddy` and reaches the app over the `cofficted_web` network, so that project must be running.

**GitHub** (environment `production`, `main` only): secrets `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS`; variables `DEPLOY_HOST`, `SITE_URL`, `SHOW_DEMO`, `TELEGRAM_BOT_USERNAME`. Repository secrets for CI: `TEST_DATABASE_URL`, `E2E_DATABASE_URL`.

## Rules

- No secrets in the repo, logs or chat. Personal data (names, phones) stays in Postgres, never in logs or URLs.
- Double booking is prevented in the database (exclusion constraint); don't work around it.
- Booking status changes go through `transitionBooking` (state machine + events + notifications).
- Every permission check uses the branch loaded from the DB, never ids from the client alone.
