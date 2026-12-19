import { expect, type APIRequestContext, type Page } from "@playwright/test";
import uz from "../../messages/uz.json";
import { bookingStatus } from "./db";
import { newGuest, pressButton, sendContact, sendStart, waitForMessage, type FakeUser } from "./telegram";

/** Each test gets its own client IP, so the per-IP draft rate limit (5 / 10 min) never trips. */
export function uniqueClientIp(): string {
  const n = () => Math.floor(Math.random() * 250) + 1;
  return `10.${n()}.${n()}.${n()}`;
}

export interface BookedDraft {
  bookingId: string;
  /** The raw `bk_<token>` start payload from the t.me deep link. */
  startPayload: string;
}

/**
 * Open the restaurant page, pick the first free slot in the next week and
 * type a name. Stops right before submitting the details form.
 */
export async function fillBookingForm(page: Page, slug: string, guestName: string): Promise<void> {
  await page.goto(`/uz/r/${slug}`);
  const booking = page.locator("#book");
  await expect(booking.getByRole("heading", { level: 2 })).toBeVisible();

  // Party of 2 is the default; the widget loads free slots for the chosen date.
  const dateButtons = booking.getByRole("group", { name: uz.Booking.date, exact: true }).getByRole("button");
  const slotButtons = booking.getByRole("group", { name: uz.Booking.time, exact: true }).getByRole("button", { name: /^\d{2}:\d{2}$/ });

  // Walk the date strip from tomorrow until a day has free times (demo hours vary by weekday).
  let picked = false;
  for (let day = 1; day < 7 && !picked; day++) {
    await dateButtons.nth(day).click();
    await expect(dateButtons.nth(day)).toHaveAttribute("aria-pressed", "true");
    picked = await slotButtons
      .first()
      .waitFor({ state: "visible", timeout: 8_000 })
      .then(() => true)
      .catch(() => false);
  }
  expect(picked, "a day with free slots in the next week").toBe(true);
  await slotButtons.first().click();

  await page.locator("#bk-name").fill(guestName);
}

export const DETAILS_SUBMIT = "form[aria-labelledby=details-title] button[type=submit]";

/**
 * Drive the restaurant page as a guest: pick a free slot, fill in a name and
 * submit. Ends on the "Confirm in Telegram" screen.
 */
export async function bookTableInUi(page: Page, slug: string, guestName: string): Promise<BookedDraft> {
  await fillBookingForm(page, slug, guestName);
  const booking = page.locator("#book");

  const statusResponse = page.waitForResponse((r) => /\/api\/bookings\/[0-9a-f-]{36}\/status/.test(r.url()));
  await page.locator(DETAILS_SUBMIT).click();

  const link = booking.locator('a[href^="https://t.me/"][href*="start=bk_"]');
  await expect(link).toBeVisible();
  const href = (await link.getAttribute("href")) ?? "";
  const match = /^https:\/\/t\.me\/[A-Za-z0-9_]+\?start=(bk_[A-Za-z0-9_-]+)$/.exec(href);
  expect(match, "deep link looks like https://t.me/<bot>?start=bk_<token>").not.toBeNull();

  const bookingId = /\/api\/bookings\/([0-9a-f-]{36})\/status/.exec((await statusResponse).url())?.[1];
  expect(bookingId, "booking id from the status poll").toBeTruthy();
  return { bookingId: bookingId as string, startPayload: match![1] };
}

/**
 * Play the guest's side of the bot conversation: /start bk_<token>, share the
 * phone, tap Confirm. Returns the fake user.
 */
export async function confirmInTelegram(
  request: APIRequestContext,
  draft: BookedDraft,
  user: FakeUser = newGuest(),
): Promise<FakeUser> {
  await sendStart(request, user, draft.startPayload);
  // A new user has no verified phone: the bot asks for the contact first.
  await waitForMessage(request, user.id, (m) => m.callbackData.length === 0, "asks for the contact");

  await sendContact(request, user);
  const summary = await waitForMessage(
    request,
    user.id,
    (m) => m.callbackData.some((d) => d.startsWith("bf:y:")),
    "booking summary with Confirm",
  );
  const confirm = summary.callbackData.find((d) => d.startsWith("bf:y:"));
  expect(confirm).toBeDefined();
  await pressButton(request, user, {
    data: confirm as string,
    chatId: user.id,
    messageId: summary.messageId,
    messageText: summary.text,
  });
  return user;
}

export async function expectBookingStatus(bookingId: string, expected: string | string[]): Promise<void> {
  const allowed = Array.isArray(expected) ? expected : [expected];
  await expect.poll(async () => allowed.includes((await bookingStatus(bookingId)) ?? "") , { timeout: 15_000, message: `booking ${allowed.join("|")}` }).toBe(true);
}
