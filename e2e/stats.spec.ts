import { expect, test } from "@playwright/test";
import platform from "../messages/platform/uz.json";
import { uniqueClientIp } from "./support/booking-flow";
import { closeDb, visitsFrom } from "./support/db";

test.afterAll(async () => {
  await closeDb();
});

test("a person is counted once with everything they opened, a script is not", async ({ page, context }, info) => {
  const source = `e2e-${info.project.name}-${Date.now() % 1e6}`;
  await context.setExtraHTTPHeaders({ "x-forwarded-for": uniqueClientIp() });

  // Playwright says it is a robot, and that is not a visit.
  await page.goto(`/uz?from=${source}`);
  await page.waitForTimeout(4000);
  expect(await visitsFrom(source)).toEqual([]);

  await context.addInitScript(() => Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false }));
  await page.reload();
  await expect.poll(() => visitsFrom(source), { timeout: 15_000 }).toEqual([{ pages: 1, opened_restaurant: false }]);

  // The next page has no `from` in its address; it is still the same visit.
  await page.goto("/uz/r/bahor-bistro-mirobod");
  await expect.poll(() => visitsFrom(source), { timeout: 15_000 }).toEqual([{ pages: 2, opened_restaurant: true }]);
});

test("the numbers are only for the Joyband team", async ({ page }) => {
  await page.goto("/platform/stats");
  await expect(page.locator("body")).not.toContainText(platform.Platform.stats.title);
});
