import { expect, test } from "@playwright/test";
import ru from "../messages/ru.json";
import uz from "../messages/uz.json";
import { DETAILS_SUBMIT, fillBookingForm, uniqueClientIp } from "./support/booking-flow";
import { closeDb, latestBookingStatusOfTelegramUser } from "./support/db";
import { installFakeWebApp, signInitData } from "./support/mini-app";
import { newGuest, sendContact } from "./support/telegram";

test.afterAll(async () => {
  await closeDb();
});

test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": uniqueClientIp() });
});

test.describe("Telegram Mini App", () => {
  test("signs in on open, books without the deep link, phone via requestContact", async ({ page, request }) => {
    const user = newGuest();
    await installFakeWebApp(page, signInitData(user, "uz"));

    // Opened from the bot's button: auto sign-in, no login panel anywhere.
    const signedIn = page.waitForResponse((r) => r.url().endsWith("/api/auth/telegram/webapp") && r.status() === 200);
    await page.goto("/uz?tgwa=1");
    await signedIn;

    await page.goto("/uz/me");
    // While the page streams in, React keeps a hidden second copy for a moment, so look inside the section.
    await expect(page.getByRole("region", { name: uz.Me.upcoming }).getByText(uz.Me.empty)).toBeVisible();
    await expect(page.getByRole("heading", { name: uz.Me.signInTitle })).toHaveCount(0);
    // The website's "Open in Telegram" button is hidden inside Telegram.
    await expect(page.getByRole("link", { name: uz.Nav.openInTelegram })).toHaveCount(0);

    await fillBookingForm(page, "bahor-bistro-mirobod", "E2E Mini App");
    const submit = page.locator(DETAILS_SUBMIT);
    await expect(submit).toContainText(uz.Booking.app.submit);
    await submit.click();

    // No deep link: the app asks Telegram for the contact straight away.
    await expect(page.locator('#book a[href*="start=bk_"]')).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => window.__jbContactRequested === true)).toBe(true);
    await expect(page.getByText(uz.Booking.app.waitingPhone)).toBeVisible();

    // Telegram delivers the shared contact to the bot, then the sheet closes.
    await sendContact(request, user);
    await page.evaluate(() => window.__jbShareContact?.(true));

    await expect(page.getByRole("heading", { name: uz.Booking.done.requestedTitle })).toBeVisible({ timeout: 20_000 });
    await expect.poll(() => latestBookingStatusOfTelegramUser(user.id)).toBe("requested");
    expect(await page.evaluate(() => window.__jbHaptics)).toContain("success");
  });

  test("opens in the user's own language on first entry", async ({ page }) => {
    const user = newGuest();
    await installFakeWebApp(page, signInitData(user, "ru"));
    await page.goto("/uz?tgwa=1");
    await expect(page).toHaveURL(/\/ru\?tgwa=1$/);
    await expect(page.getByRole("link", { name: ru.Nav.myBookings }).first()).toBeVisible();
  });

  test("refuses forged initData and keeps the web sign-in", async ({ page }) => {
    const user = newGuest();
    await installFakeWebApp(page, signInitData(user, "uz", "999:not-the-bot"));
    const refused = page.waitForResponse((r) => r.url().endsWith("/api/auth/telegram/webapp"));
    await page.goto("/uz/me?tgwa=1");
    expect((await refused).status()).toBe(401);
    await expect(page.getByRole("heading", { name: uz.Me.signInTitle })).toBeVisible();
  });
});

test.describe("website", () => {
  test("offers Open in Telegram, pointing at the bot's app start", async ({ page }) => {
    await page.goto("/uz");
    const link = page.getByRole("link", { name: uz.Nav.openInTelegram });
    await expect(link).toHaveAttribute("href", /^https:\/\/t\.me\/[A-Za-z0-9_]+\?start=app$/);
  });
});
