import { expect, test } from "@playwright/test";
import uz from "../messages/uz.json";
import { bookTableInUi, confirmInTelegram, expectBookingStatus, uniqueClientIp } from "./support/booking-flow";
import { closeDb } from "./support/db";
import { newGuest, pressButton, sendContact, sendStart, sentMessages, waitForMessage } from "./support/telegram";

test.afterAll(async () => {
  await closeDb();
});

// The guest's browser: unique client IP per test (draft rate limit is per IP).
test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": uniqueClientIp() });
});

test.describe("guest booking, manual approval (Bahor Bistro)", () => {
  test("pick a slot, confirm in Telegram, booking is requested", async ({ page, request }) => {
    const draft = await bookTableInUi(page, "bahor-bistro-mirobod", "E2E Guest");

    // The draft holds a table; the page waits for Telegram.
    await expectBookingStatus(draft.bookingId, "pending");
    await expect(page.getByText(uz.Booking.confirm.waiting)).toBeVisible();

    await confirmInTelegram(request, draft);

    // Poll picks the new status up (every 3 s).
    await expect(page.getByRole("heading", { name: uz.Booking.done.requestedTitle })).toBeVisible({ timeout: 20_000 });
    await expectBookingStatus(draft.bookingId, "requested");
  });

  test("cancelling the draft in Telegram releases the hold", async ({ page, request }) => {
    const draft = await bookTableInUi(page, "bahor-bistro-mirobod", "E2E Cancel");
    const user = newGuest();

    await sendStart(request, user, draft.startPayload);
    await sendContact(request, user);
    const summary = await waitForMessage(request, user.id, (m) => m.callbackData.some((d) => d.startsWith("bf:n:")), "summary");
    await pressButton(request, user, {
      data: summary.callbackData.find((d) => d.startsWith("bf:n:")) as string,
      chatId: user.id,
      messageId: summary.messageId,
      messageText: summary.text,
    });

    await expectBookingStatus(draft.bookingId, "expired");
    await expect(page.getByRole("alert").getByRole("heading", { name: uz.Booking.expired.title })).toBeVisible({ timeout: 20_000 });
  });
});

test.describe("guest booking, auto-confirm (Zarafshon Grill)", () => {
  test("booking is confirmed straight away and the guest is told in Telegram", async ({ page, request }) => {
    const draft = await bookTableInUi(page, "zarafshon-grill-chilonzor", "E2E Auto");
    const user = await confirmInTelegram(request, draft);

    await expect(page.getByRole("heading", { name: uz.Booking.done.confirmedTitle })).toBeVisible({ timeout: 20_000 });
    await expectBookingStatus(draft.bookingId, "confirmed");

    // The confirmation reaches the guest in Telegram (after() dispatch of the queued notification).
    await expect
      .poll(async () => (await sentMessages(request, user.id)).map((m) => m.text).at(-1), { timeout: 20_000 })
      .toContain("Zarafshon Grill");
  });
});
