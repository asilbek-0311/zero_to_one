import { expect, test } from "@playwright/test";
import uz from "../messages/uz.json";
import listings from "../src/lib/listings/listings.json";
import { uniqueClientIp } from "./support/booking-flow";
import { closeDb, listingActions } from "./support/db";

test.afterAll(async () => {
  await closeDb();
});

test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": uniqueClientIp() });
});

test("a guest finds a restaurant, sees its phone and calls; each step is counted once", async ({ page }, info) => {
  // A different restaurant per project, so parallel runs do not count each other.
  const place = listings[info.project.name === "mobile" ? 41 : 40];
  const before = (await listingActions(place.id)).length;

  await page.goto("/uz?from=instagram");
  const section = page.getByRole("region", { name: uz.Listings.title });
  await expect(section.getByRole("article")).toHaveCount(12);
  expect(await page.content()).not.toContain(place.phone);

  // Search drops `from` from the address; the source must survive.
  await page.getByRole("searchbox").fill(place.name);
  await page.getByRole("search").getByRole("button", { name: uz.Home.submit, exact: true }).click();
  await expect(page).toHaveURL(/[?&]q=/);
  const card = page.locator(`article[aria-labelledby="l-${place.id}"]`);
  await card.getByRole("button").click();

  const call = card.getByRole("link", { name: new RegExp(uz.Listings.call) });
  await expect(call).toHaveAttribute("href", `tel:${place.phone}`);
  await call.evaluate((link) => link.addEventListener("click", (event) => event.preventDefault()));
  await call.click();
  await call.click();
  await card.getByRole("button", { name: uz.Listings.copy }).click();

  await expect.poll(async () => (await listingActions(place.id)).length).toBe(before + 3);
  expect(await listingActions(place.id)).toEqual(expect.arrayContaining(["call instagram 2", "copy instagram 1", "reveal instagram 1"]));
});

test("the number is only for people on the site", async ({ request }) => {
  const url = `/api/listings/${listings[0].id}`;
  expect((await request.post(url, { data: { action: "reveal" }, headers: { "sec-fetch-site": "cross-site" } })).status()).toBe(403);
  expect((await request.post(url, { data: { action: "steal" } })).status()).toBe(400);
  expect((await request.post("/api/listings/nope", { data: { action: "reveal" } })).status()).toBe(404);
  // A robot gets an answer but is not counted.
  const before = await listingActions(listings[0].id);
  const robot = await request.post(url, { data: { action: "reveal" }, headers: { "user-agent": "Googlebot/2.1" } });
  expect(await robot.json()).toEqual({ phone: listings[0].phone });
  expect(await listingActions(listings[0].id)).toEqual(before);
});
