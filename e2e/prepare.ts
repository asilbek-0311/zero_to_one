/**
 * Run before `next build` by the Playwright webServer command: apply
 * migrations and reload the demo seed on the E2E database. (Playwright starts
 * the web server before globalSetup, and the build prerenders from the DB, so
 * this cannot live in globalSetup.)
 */
import { execFileSync } from "node:child_process";

// DATABASE_URL is deliberately the E2E branch here, so the guard in
// requireE2eDatabaseUrl() cannot run in this process; playwright.config.ts did.
if (process.env.E2E_GUARD_OK !== "1" || process.env.DATABASE_URL !== process.env.E2E_DATABASE_URL) {
  throw new Error("e2e/prepare.ts runs only through `pnpm e2e` (Playwright webServer).");
}
const env = process.env;
const run = (args: string[]) => execFileSync("pnpm", ["exec", ...args], { env, stdio: "inherit" });

console.log("[e2e] migrating the E2E database");
run(["drizzle-kit", "migrate"]);
console.log("[e2e] seeding demo data");
run(["tsx", "src/db/seed/index.ts"]);
console.log("[e2e] importing the phone list");
run(["tsx", "scripts/import-listings.ts"]);
