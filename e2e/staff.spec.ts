import { expect, test } from "@playwright/test";
import { bookTableInUi, confirmInTelegram, expectBookingStatus, uniqueClientIp } from "./support/booking-flow";
import { closeDb } from "./support/db";
import { newGuest, pressButton, recordedCalls, sentMessages, staffChatId, waitForMessage } from "./support/telegram";

test.afterAll(async () => {
  await closeDb();
});

test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": uniqueClientIp() });
});

test("staff accept in the staff chat confirms the booking and notifies the guest", async ({ page, request }) => {
  const draft = await bookTableInUi(page, "bahor-bistro-mirobod", "E2E Staff");
  const guest = await confirmInTelegram(request, draft, newGuest());
  await expectBookingStatus(draft.bookingId, "requested");

  // The staff alert for this booking carries Accept / Decline buttons (bk:c / bk:d).
  const accept = `bk:c:${draft.bookingId}`;
  const alert = await waitForMessage(
    request,
    staffChatId(),
    (m) => m.callbackData.includes(accept),
    "staff alert with Accept",
  );
  expect(alert.callbackData).toContain(`bk:d:${draft.bookingId}`);

  const messagesBefore = (await sentMessages(request, guest.id)).length;

  // Somebody in the staff group presses Accept.
  await pressButton(request, newGuest(), {
    data: accept,
    chatId: staffChatId(),
    messageId: alert.messageId,
    messageText: alert.text,
  });

  await expectBookingStatus(draft.bookingId, "confirmed");

  // The guest hears about it in Telegram (queued, then dispatched after the webhook responds).
  await expect
    .poll(async () => (await sentMessages(request, guest.id)).slice(messagesBefore).map((m) => m.text), { timeout: 20_000 })
    .toEqual([expect.stringContaining("Bahor Bistro")]);

  // ...and the staff alert is edited to show the outcome.
  const edits = (await recordedCalls(request)).filter(
    (c) => c.method === "editMessageText" && Number(c.params.chat_id) === staffChatId() && c.params.message_id === alert.messageId,
  );
  expect(edits).toHaveLength(1);
});
