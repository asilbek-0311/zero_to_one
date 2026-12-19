<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Joyband project rules

- Read `docs/ROADMAP.md` first. Take the next unchecked item, mark it `(wip)`, and tick it (with a one-line note) in the same PR that finishes it. Add a `CHANGELOG.md` line.
- Specs: `docs/SPEC-MVP.md` wins over `docs/SPEC.md`. UI rules: `docs/DESIGN.md` (wins over the look of `docs/prototype/`, which still describes the flows).
- Before done: `pnpm lint`, `pnpm typecheck`, `pnpm test` (and `pnpm test:db` when DB code changed) must pass.
- Never commit or print secrets (`.env`). Never log personal data.
- Booking status changes only via `src/lib/bookings/transition.ts`; permissions via `src/lib/auth/permissions.ts` with the branch loaded from the DB.
