import { defineConfig, devices } from "@playwright/test";
import { e2eEnv, requireE2eDatabaseUrl } from "./e2e/support/env";
import { loadDotEnv } from "./e2e/support/dotenv";
import { serverEnv } from "./e2e/support/server-env";

/**
 * E2E for the guest booking flow. Runs against a production build of the app
 * (`next build` + `next start`) on free ports, backed by the dedicated Neon
 * branch in E2E_DATABASE_URL, with the Telegram Bot API replaced by a local fake.
 * See the "E2E tests" section of docs/SETUP.md.
 */
loadDotEnv();
requireE2eDatabaseUrl(); // refuses to run against the app or test database

const env = e2eEnv();
const webServerEnv = Object.fromEntries(
  Object.entries(serverEnv()).filter((entry): entry is [string, string] => entry[1] !== undefined),
);

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  outputDir: "test-results",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: env.baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    {
      name: "mobile",
      use: { ...devices["Desktop Chrome"], viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true },
    },
  ],
  webServer: {
    // prepare: migrate + seed the E2E DB; the build prerenders from it.
    command: `pnpm exec tsx e2e/prepare.ts && pnpm exec next build && pnpm exec next start --hostname 127.0.0.1 --port ${env.appPort}`,
    url: `${env.baseURL}/uz`,
    env: webServerEnv,
    reuseExistingServer: false,
    timeout: 10 * 60_000,
    stdout: "pipe",
    stderr: "pipe",
  },
});
