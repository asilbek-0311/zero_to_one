import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { createLinkToken, getLinkTokenStatus } from "@/lib/auth/link-tokens";
import { createStaffInvite, revokeStaffInvite } from "@/lib/auth/staff-invites";
import { openTestDb } from "@/lib/auth/test-db";
import { createBooking } from "@/lib/bookings/create";
import { transitionBooking } from "@/lib/bookings/transition";
import type { BotApi, ReplyMarkup, TelegramMessage } from "@/lib/telegram/bot-api";
import { createGroupConnectLink } from "@/lib/telegram/group-connect";
import { localDateTime } from "@/lib/time";
import type { BotDeps } from "./context";
import { handleUpdate } from "./handle-update";
import { bookingLimitText, t } from "./texts";
import { parseUpdate, type TelegramUpdate } from "./update";

const { pool, db } = openTestDb();

const STAFF_CHAT = -100999;
const START = localDateTime("2027-03-12", "19:00");
const NOW = new Date(START.getTime() - 24 * 3600_000);

interface Sent {
  method: "send" | "edit" | "answer";
  chatId?: number | string;
  text?: string;
  replyMarkup?: ReplyMarkup;
  showAlert?: boolean;
}

function fakeBot(log: Sent[]): BotApi {
  let nextId = 1000;
  return {
    async sendMessage(chatId, text, options = {}) {
      log.push({ method: "send", chatId, text, replyMarkup: options.replyMarkup });
      return { message_id: nextId++, chat: { id: Number(chatId), type: "private" }, date: 0, text } satisfies TelegramMessage;
    },
    async editMessageText(chatId, _messageId, text, options = {}) {
      log.push({ method: "edit", chatId, text, replyMarkup: options.replyMarkup });
      return true;
    },
    async answerCallbackQuery(_id, options = {}) {
      log.push({ method: "answer", text: options.text, showAlert: options.showAlert });
      return true;
    },
    async setWebhook() {
      return true;
    },
  };
}

let log: Sent[];
let deps: BotDeps;
let branchId: string;
let restaurantId: string;
let tableIds: string[];
let updateId = 1;

const person = (id: number, language_code = "ru") => ({ id, is_bot: false, first_name: `User${id}`, language_code });

function update(body: Record<string, unknown>): TelegramUpdate {
  const parsed = parseUpdate({ update_id: updateId++, ...body });
  if (!parsed) throw new Error("bad test update");
  return parsed;
}

const text = (fromId: number, value: string) =>
  update({ message: { message_id: updateId, from: person(fromId), chat: { id: fromId, type: "private" }, date: 0, text: value } });

const contact = (fromId: number, userId: number, phone: string) =>
  update({
    message: { message_id: updateId, from: person(fromId), chat: { id: fromId, type: "private" }, date: 0, contact: { phone_number: phone, user_id: userId } },
  });

const press = (fromId: number, data: string, chatId = fromId, messageText = "original") =>
  update({
    callback_query: { id: `cb${updateId}`, from: person(fromId), data, message: { message_id: 1, chat: { id: chatId, type: chatId < 0 ? "supergroup" : "private" }, text: messageText } },
  });

/** The callback data of the first inline button in the last message sent. */
function lastButtons(): string[] {
  const markup = log.filter((l) => l.method === "send").at(-1)?.replyMarkup;
  if (!markup || !("inline_keyboard" in markup)) return [];
  return markup.inline_keyboard.flat().map((b) => b.callback_data ?? "");
}

async function newDraft(tableIndex = 0) {
  const draft = await createBooking(db, {
    branchId,
    partySize: 2,
    startsAt: START,
    status: "pending",
    source: "web",
    guestName: "Web Name",
    tableId: tableIds[tableIndex],
    now: NOW,
  });
  const link = await createLinkToken(db, { purpose: "booking", bookingId: draft.id, now: NOW });
  return { draft, token: link.token };
}

const bookingStatus = async (id: string) =>
  (await db.select({ s: schema.bookings.status }).from(schema.bookings).where(eq(schema.bookings.id, id)))[0]?.s;

beforeAll(async () => {
  await db.execute(sql`TRUNCATE restaurants, users, notifications, telegram_link_tokens CASCADE`);
  const [restaurant] = await db.insert(schema.restaurants).values({ name: "Bot Kitchen", slug: "bot-kitchen" }).returning();
  restaurantId = restaurant.id;
  const [branch] = await db
    .insert(schema.branches)
    .values({ restaurantId, name: "Centre", slug: "bot-centre", city: "tashkent", staffChatId: STAFF_CHAT, phone: "+998712000000" })
    .returning();
  branchId = branch.id;
  const tables = await db
    .insert(schema.diningTables)
    .values([1, 2, 3, 4].map((n) => ({ branchId, label: String(n), seatsMin: 1, seatsMax: 4 })))
    .returning();
  tableIds = tables.map((x) => x.id);
});

beforeEach(async () => {
  log = [];
  deps = { db, bot: fakeBot(log), siteUrl: "https://joyband.vercel.app", now: () => NOW };
  await db.delete(schema.notifications);
  await db.delete(schema.bookings).where(eq(schema.bookings.branchId, branchId));
  await db.delete(schema.guests);
  await db.delete(schema.telegramLinkTokens);
  await db.delete(schema.staffInvites);
  await db.delete(schema.memberships);
  await db.delete(schema.users);
});

afterAll(async () => {
  await db.execute(sql`TRUNCATE restaurants, users, notifications, telegram_link_tokens CASCADE`);
  await pool.end();
});

describe("booking deep link with the contact step", () => {
  it("asks for the contact, rejects someone else's, then finalizes on Confirm", async () => {
    const { draft, token } = await newDraft();

    await handleUpdate(deps, text(501, `/start bk_${token}`));
    const ask = log.at(-1);
    expect(ask?.text).toBe(t("ru", "askContact"));
    expect(ask?.replyMarkup).toMatchObject({ keyboard: [[{ request_contact: true }]] });
    // Opening the link does not confirm it: the web cannot claim it yet.
    expect(await getLinkTokenStatus(db, { token, purpose: "booking", now: NOW })).toBe("pending");

    await handleUpdate(deps, contact(501, 999, "+998 90 111 22 33"));
    expect(log.at(-1)?.text).toBe(t("ru", "contactNotOwn"));
    const [before] = await db.select().from(schema.users).where(eq(schema.users.telegramId, 501));
    expect(before.phone).toBeNull();

    await handleUpdate(deps, contact(501, 501, "998901112233"));
    const [after] = await db.select().from(schema.users).where(eq(schema.users.telegramId, 501));
    expect(after.phone).toBe("+998901112233");
    expect(log.at(-2)).toMatchObject({ text: t("ru", "phoneSaved"), replyMarkup: { remove_keyboard: true } });
    const [confirm, cancel] = lastButtons();
    expect(confirm).toMatch(/^bf:y:/);
    expect(cancel).toMatch(/^bf:n:/);

    // A stranger pressing the button (e.g. forwarded message) cannot use it.
    await handleUpdate(deps, press(777, confirm));
    expect(await bookingStatus(draft.id)).toBe("pending");

    await handleUpdate(deps, press(501, confirm));
    expect(await bookingStatus(draft.id)).toBe("requested");
    expect(await getLinkTokenStatus(db, { token, purpose: "booking", now: NOW })).toBe("confirmed");
    expect(log.at(-1)).toMatchObject({ method: "edit" });
    expect(log.at(-1)?.text).toContain(t("ru", "requested"));

    const [n] = await db.select().from(schema.notifications);
    expect(n.recipient).toBe(String(STAFF_CHAT));
    expect(n.payload).toMatchObject({ kind: "booking_requested", data: { guestPhone: "+998901112233" } });

    // Re-opening the link shows the status instead of a second summary.
    await handleUpdate(deps, text(501, `/start bk_${token}`));
    expect(log.at(-1)?.text).toContain("ждёт ответа ресторана");
  });

  it("skips the contact step for a user with a phone, and Cancel releases the hold", async () => {
    await db.insert(schema.users).values({ name: "Known", telegramId: 502, phone: "+998901112244", locale: "uz" });
    const { draft, token } = await newDraft();
    await handleUpdate(deps, text(502, `/start bk_${token}`));
    const [, cancel] = lastButtons();
    expect(log.at(-1)?.text).toContain("Bronni tasdiqlaysizmi?");
    await handleUpdate(deps, press(502, cancel));
    expect(await bookingStatus(draft.id)).toBe("expired");
  });

  it("refuses a phone that belongs to another account", async () => {
    await db.insert(schema.users).values({ name: "Owner", telegramId: 503, phone: "+998901112255" });
    const { token } = await newDraft();
    await handleUpdate(deps, text(504, `/start bk_${token}`));
    await handleUpdate(deps, contact(504, 504, "+998901112255"));
    expect(log.at(-1)?.text).toBe(t("ru", "phoneInUse"));
  });

  it("answers an unknown or expired link politely", async () => {
    await handleUpdate(deps, text(505, `/start bk_${"a".repeat(43)}`));
    expect(log.at(-1)?.text).toBe(t("ru", "linkExpired"));
  });

  it("tells the guest when they hit the 3 active future bookings limit for a branch", async () => {
    const [user] = await db.insert(schema.users).values({ name: "Busy", telegramId: 506, phone: "+998901112266", locale: "ru" }).returning();
    const [guest] = await db.insert(schema.guests).values({ restaurantId, name: "Busy", phone: user.phone, userId: user.id }).returning();
    for (let i = 0; i < 3; i++) {
      await createBooking(db, {
        branchId,
        partySize: 2,
        startsAt: new Date(START.getTime() + (i + 1) * 24 * 3600_000),
        status: "confirmed",
        source: "web",
        guestId: guest.id,
        tableId: tableIds[i],
        now: NOW,
      });
    }
    const { draft, token } = await newDraft(3);
    await handleUpdate(deps, text(506, `/start bk_${token}`));
    const [confirm] = lastButtons();
    await handleUpdate(deps, press(506, confirm));
    expect(await bookingStatus(draft.id)).toBe("expired");
    expect(log.at(-1)?.text).toContain(bookingLimitText("ru"));
  });
});

describe("web login", () => {
  it("binds the token only after the Confirm tap", async () => {
    const { token } = await createLinkToken(db, { purpose: "login", now: NOW });
    await handleUpdate(deps, text(601, `/start login_${token}`));
    expect(await getLinkTokenStatus(db, { token, purpose: "login", now: NOW })).toBe("pending");
    const [confirm] = lastButtons();
    expect(confirm).toBe(`lg:y:${token}`);
    await handleUpdate(deps, press(601, confirm));
    expect(await getLinkTokenStatus(db, { token, purpose: "login", now: NOW })).toBe("confirmed");
    expect(log.at(-1)).toMatchObject({ method: "edit", text: t("ru", "loginDone") });
  });

  it("Cancel leaves the token unconfirmed", async () => {
    const { token } = await createLinkToken(db, { purpose: "login", now: NOW });
    await handleUpdate(deps, text(602, `/start login_${token}`));
    await handleUpdate(deps, press(602, "lg:n"));
    expect(await getLinkTokenStatus(db, { token, purpose: "login", now: NOW })).toBe("pending");
  });
});

describe("staff Accept / Decline", () => {
  async function requestedBooking(tableIndex: number) {
    const [user] = await db.insert(schema.users).values({ name: "G", telegramId: 700 + tableIndex, phone: `+99890111330${tableIndex}` }).returning();
    const [guest] = await db
      .insert(schema.guests)
      .values({ restaurantId, name: "G", phone: user.phone, userId: user.id })
      .returning();
    return createBooking(db, {
      branchId, partySize: 2, startsAt: START, status: "requested", source: "web", guestId: guest.id, tableId: tableIds[tableIndex], now: NOW,
    });
  }

  it("accepts presses from the staff chat and edits the message", async () => {
    const booking = await requestedBooking(0);
    await handleUpdate(deps, press(801, `bk:c:${booking.id}`, STAFF_CHAT, "Yangi bron <so'rovi>"));
    expect(await bookingStatus(booking.id)).toBe("confirmed");
    const edit = log.find((l) => l.method === "edit");
    expect(edit?.chatId).toBe(STAFF_CHAT);
    expect(edit?.text).toBe("Yangi bron &lt;so'rovi&gt;\n\n<b>Подтверждено</b> — User801");

    // A second press reports the booking as already handled.
    await handleUpdate(deps, press(802, `bk:d:${booking.id}`, STAFF_CHAT));
    expect(await bookingStatus(booking.id)).toBe("confirmed");
    expect(log.filter((l) => l.method === "answer").at(-1)?.showAlert).toBe(true);
  });

  it("denies strangers outside the staff chat", async () => {
    const booking = await requestedBooking(1);
    await handleUpdate(deps, press(803, `bk:c:${booking.id}`, 803));
    expect(await bookingStatus(booking.id)).toBe("requested");
    expect(log.at(-1)).toMatchObject({ method: "answer", text: t("ru", "staffNotAllowed"), showAlert: true });
  });

  it("lets a linked branch member decide from a private chat", async () => {
    const booking = await requestedBooking(2);
    const [host] = await db.insert(schema.users).values({ name: "Host", telegramId: 804 }).returning();
    await db.insert(schema.memberships).values({ userId: host.id, restaurantId, role: "host", status: "active" });
    await handleUpdate(deps, press(804, `bk:d:${booking.id}`, 804));
    expect(await bookingStatus(booking.id)).toBe("declined");
    const [n] = await db.select().from(schema.notifications);
    expect(n.payload).toMatchObject({ kind: "booking_declined" });
  });
});

describe("staff Table cleaned", () => {
  async function clearingBooking(tableIndex: number) {
    const booking = await createBooking(db, { branchId, partySize: 2, startsAt: START, status: "confirmed", source: "walk_in", guestName: "Walk", tableId: tableIds[tableIndex], now: NOW });
    await transitionBooking(db, { bookingId: booking.id, to: "seated", actor: { type: "staff" }, now: START });
    await transitionBooking(db, { bookingId: booking.id, to: "clearing", actor: { type: "staff" }, now: START });
    return booking;
  }
  const lastEdit = () => log.filter((l) => l.method === "edit").at(-1);

  it("completes the booking from the staff chat and shows who tapped", async () => {
    const booking = await clearingBooking(0);
    await handleUpdate(deps, press(811, `bk:t:${booking.id}`, STAFF_CHAT, "Stol tozalanmoqda <3>"));
    expect(await bookingStatus(booking.id)).toBe("completed");
    expect(lastEdit()?.chatId).toBe(STAFF_CHAT);
    expect(lastEdit()?.text).toBe("Stol tozalanmoqda &lt;3&gt;\n\n<b>Стол чист</b> — User811");
    expect(lastEdit()?.replyMarkup).toBeUndefined();
    const [event] = (await db.select().from(schema.bookingEvents).where(eq(schema.bookingEvents.bookingId, booking.id))).slice(-1);
    expect(event).toMatchObject({ toStatus: "completed", meta: { actor: "staff", reason: "telegram_table_cleaned_staff_chat" } });
  });

  it("says already done when auto-complete got there first, without failing", async () => {
    const booking = await clearingBooking(1);
    await transitionBooking(db, { bookingId: booking.id, to: "completed", actor: { type: "system" }, reason: "clearing_elapsed", now: START });
    await handleUpdate(deps, press(812, `bk:t:${booking.id}`, STAFF_CHAT));
    expect(log.find((l) => l.method === "answer")).toMatchObject({ text: t("ru", "tableAlreadyDone"), showAlert: false });
    expect(lastEdit()?.text).toContain(t("ru", "tableAlreadyDone"));
    expect(await bookingStatus(booking.id)).toBe("completed");
  });

  it("denies strangers outside the staff chat and leaves the booking clearing", async () => {
    const booking = await clearingBooking(2);
    await handleUpdate(deps, press(813, `bk:t:${booking.id}`, 813));
    expect(await bookingStatus(booking.id)).toBe("clearing");
    expect(log.at(-1)).toMatchObject({ method: "answer", text: t("ru", "staffNotAllowed"), showAlert: true });
  });

  it("lets a linked branch member tap it from a private chat", async () => {
    const booking = await clearingBooking(3);
    const [host] = await db.insert(schema.users).values({ name: "Host", telegramId: 814 }).returning();
    await db.insert(schema.memberships).values({ userId: host.id, restaurantId, role: "host", status: "active" });
    await handleUpdate(deps, press(814, `bk:t:${booking.id}`, 814));
    expect(await bookingStatus(booking.id)).toBe("completed");
  });

  it("refuses a booking that is not clearing", async () => {
    const booking = await createBooking(db, { branchId, partySize: 2, startsAt: START, status: "confirmed", source: "walk_in", guestName: "Walk", tableId: tableIds[0], now: NOW });
    await handleUpdate(deps, press(815, `bk:t:${booking.id}`, STAFF_CHAT));
    expect(await bookingStatus(booking.id)).toBe("confirmed");
    expect(log.at(-1)).toMatchObject({ method: "answer", text: t("ru", "tableNotCleaning"), showAlert: true });
  });
});

describe("guest Keep / Cancel", () => {
  async function confirmedFor(telegramId: number, startsAt = START) {
    const [user] = await db.insert(schema.users).values({ name: "Guest", telegramId, phone: `+9989011144${telegramId % 100}` }).returning();
    const [guest] = await db.insert(schema.guests).values({ restaurantId, name: "Guest", phone: user.phone, userId: user.id }).returning();
    return createBooking(db, { branchId, partySize: 2, startsAt, status: "confirmed", source: "web", guestId: guest.id, tableId: tableIds[3], now: NOW });
  }

  it("lets the owner cancel before the cutoff and alerts staff", async () => {
    const booking = await confirmedFor(901);
    await handleUpdate(deps, press(902, `bk:x:${booking.id}`));
    expect(await bookingStatus(booking.id)).toBe("confirmed");
    await handleUpdate(deps, press(901, `bk:x:${booking.id}`));
    expect(await bookingStatus(booking.id)).toBe("cancelled");
    const [n] = await db.select().from(schema.notifications);
    expect(n.recipient).toBe(String(STAFF_CHAT));
  });

  it("refuses after the cutoff and points to the restaurant phone", async () => {
    const soon = new Date(NOW.getTime() + 60 * 60_000); // default cutoff is 120 min
    const booking = await confirmedFor(903, soon);
    await handleUpdate(deps, press(903, `bk:x:${booking.id}`));
    expect(await bookingStatus(booking.id)).toBe("confirmed");
    expect(log.at(-1)?.text).toContain("+998712000000");
  });

  it("Keep marks the guest as coming", async () => {
    const booking = await confirmedFor(904);
    await handleUpdate(deps, press(904, `bk:k:${booking.id}`));
    const [row] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, booking.id));
    expect(row.guestConfirmed).toBe(true);
  });

  it("/my lists upcoming bookings", async () => {
    await confirmedFor(905);
    await handleUpdate(deps, text(905, "/my"));
    expect(log.at(-1)?.text).toContain("Bot Kitchen (Centre)");
  });
});

describe("staff invites", () => {
  it("creates an active membership on Accept and blocks reuse by a second person", async () => {
    const invite = await createStaffInvite(db, {
      restaurantId,
      branchIds: [branchId],
      role: "host",
      now: NOW,
    });
    await handleUpdate(deps, text(1101, `/start invite_${invite.token}`));
    expect(log.at(-1)?.text).toContain("Bot Kitchen");
    expect(log.at(-1)?.text).toContain("Centre");
    const [accept] = lastButtons();
    expect(accept).toBe(`iv:y:${invite.id}`);

    await handleUpdate(deps, press(1101, accept));
    expect(log.at(-1)).toMatchObject({ method: "edit" });
    expect(log.at(-1)?.text).toContain("https://joyband.vercel.app/admin");

    const [u] = await db.select().from(schema.users).where(eq(schema.users.telegramId, 1101));
    const [m] = await db.select().from(schema.memberships).where(eq(schema.memberships.userId, u.id));
    expect(m).toMatchObject({ restaurantId, role: "host", status: "active", branchIds: [branchId] });

    // Single-use: another user tapping the same button gets inviteInvalid.
    await handleUpdate(deps, press(1102, accept));
    expect(log.at(-1)?.text).toBe(t("ru", "inviteInvalid"));
    const [u2] = await db.select().from(schema.users).where(eq(schema.users.telegramId, 1102));
    expect(await db.select().from(schema.memberships).where(eq(schema.memberships.userId, u2.id))).toHaveLength(0);
  });

  it("rejects revoked invites and leaves declined invites unaccepted", async () => {
    const invite = await createStaffInvite(db, { restaurantId, role: "manager", now: NOW });
    await handleUpdate(deps, text(1103, `/start invite_${invite.token}`));
    const [, decline] = lastButtons();
    await handleUpdate(deps, press(1103, decline));
    expect(log.at(-1)?.text).toBe(t("ru", "inviteDeclined"));
    expect(await db.select().from(schema.memberships)).toHaveLength(0);

    expect(await revokeStaffInvite(db, { inviteId: invite.id, restaurantId, now: NOW })).toBe(true);
    await handleUpdate(deps, text(1104, `/start invite_${invite.token}`));
    expect(log.at(-1)?.text).toBe(t("ru", "inviteInvalid"));
  });

  it("never downgrades an existing active owner", async () => {
    const [owner] = await db.insert(schema.users).values({ name: "Owner", telegramId: 1105 }).returning();
    await db.insert(schema.memberships).values({ userId: owner.id, restaurantId, role: "owner", status: "active" });

    const invite = await createStaffInvite(db, { restaurantId, branchIds: [branchId], role: "host", now: NOW });
    await handleUpdate(deps, text(1105, `/start invite_${invite.token}`));
    const [accept] = lastButtons();
    await handleUpdate(deps, press(1105, accept));

    const [m] = await db.select().from(schema.memberships).where(eq(schema.memberships.userId, owner.id));
    expect(m.role).toBe("owner");
    expect(m.status).toBe("active");
  });
});

describe("routing", () => {
  it("ignores group messages and welcomes plain /start", async () => {
    expect(
      await handleUpdate(deps, update({ message: { message_id: 1, from: person(1), chat: { id: STAFF_CHAT, type: "supergroup" }, date: 0, text: "/start" } })),
    ).toBe("ignored");
    expect(log).toHaveLength(0);
    await handleUpdate(deps, text(1001, "/start"));
    expect(log.at(-1)?.text).toContain('href="https://joyband.vercel.app"');
  });

  it("answers /start and /start app with the Open Joyband Mini App button in the user's language", async () => {
    await handleUpdate(deps, text(1002, "/start app"));
    expect(log.at(-1)?.replyMarkup).toEqual({
      inline_keyboard: [[{ text: "Открыть Joyband", web_app: { url: "https://joyband.vercel.app/ru?tgwa=1" } }]],
    });
    await handleUpdate(deps, text(1002, "/start"));
    expect(log.at(-1)?.replyMarkup).toMatchObject({ inline_keyboard: [[{ web_app: { url: "https://joyband.vercel.app/ru?tgwa=1" } }]] });
  });

  it("leaves the Mini App button out when the site is not https", async () => {
    deps = { ...deps, siteUrl: "http://127.0.0.1:3000" };
    await handleUpdate(deps, text(1003, "/start app"));
    expect(log.at(-1)?.replyMarkup).toBeUndefined();
    expect(log.at(-1)?.text).toContain(t("ru", "welcome"));
  });
});

describe("contact from the Mini App (requestContact)", () => {
  it("saves the phone with one short reply when no booking link is waiting", async () => {
    await handleUpdate(deps, contact(1101, 1101, "+998 90 555 11 22"));
    const [user] = await db.select().from(schema.users).where(eq(schema.users.telegramId, 1101));
    expect(user.phone).toBe("+998905551122");
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ method: "send", text: t("ru", "phoneSaved"), replyMarkup: { remove_keyboard: true } });
  });

  it("still refuses someone else's contact", async () => {
    await handleUpdate(deps, contact(1102, 4242, "+998905551133"));
    const [user] = await db.select().from(schema.users).where(eq(schema.users.telegramId, 1102));
    expect(user.phone).toBeNull();
    expect(log.at(-1)?.text).toBe(t("ru", "contactNotOwn"));
  });
});

describe("Telegram group connect and /chatid", () => {
  const groupText = (fromId: number, chatId: number, value: string, title = "Bot Kitchen Staff") =>
    update({
      message: {
        message_id: updateId,
        from: person(fromId),
        chat: { id: chatId, type: "supergroup", title },
        date: 0,
        text: value,
      },
    });

  it("links a branch group via /start@bot grp_<token>, switches booking_via to restaurant, and blocks unauthorized senders without consuming the token", async () => {
    await db
      .update(schema.branches)
      .set({ staffChatId: null, staffChatTitle: null, bookingVia: "joyband" })
      .where(eq(schema.branches.id, branchId));

    const { token } = await createGroupConnectLink(db, { branchId, botUsername: "joyband_uz_bot", now: NOW });

    // Private chat gets a hint to use a group.
    await handleUpdate(deps, text(1201, `/start grp_${token}`));
    expect(log.at(-1)?.text).toBe(t("ru", "groupConnectPrivateOnly"));

    // Stranger in the group is refused and the token stays valid.
    expect(await handleUpdate(deps, groupText(1202, -100555111, `/start@joyband_uz_bot grp_${token}`))).toBe("message");
    expect(log.at(-1)?.text).toBe(t("ru", "groupConnectNotAllowed"));
    const [stillUnlinked] = await db.select().from(schema.branches).where(eq(schema.branches.id, branchId));
    expect(stillUnlinked.staffChatId).toBeNull();
    expect(stillUnlinked.bookingVia).toBe("joyband");

    // Branch manager succeeds, sets staffChatId + staffChatTitle, and switches bookingVia -> restaurant.
    const [manager] = await db.insert(schema.users).values({ name: "Manager", telegramId: 1203, locale: "uz" }).returning();
    await db
      .insert(schema.memberships)
      .values({ userId: manager.id, restaurantId, role: "manager", status: "active", branchIds: [branchId] });

    expect(
      await handleUpdate(deps, groupText(1203, -100555111, `/start@joyband_uz_bot grp_${token}`, "Bahor Hostess")),
    ).toBe("message");
    expect(log.at(-1)?.text).toContain("Guruh ulandi");

    const [linked] = await db.select().from(schema.branches).where(eq(schema.branches.id, branchId));
    expect(linked.staffChatId).toBe(-100555111);
    expect(linked.staffChatTitle).toBe("Bahor Hostess");
    expect(linked.bookingVia).toBe("restaurant");

    // Single-use: replaying the same token fails.
    await handleUpdate(deps, groupText(1203, -100555222, `/start grp_${token}`, "Other"));
    expect(log.at(-1)?.text).toBe(t("ru", "groupConnectInvalid"));

    // Restore branch staffChatId for any later tests.
    await db
      .update(schema.branches)
      .set({ staffChatId: STAFF_CHAT, staffChatTitle: null, bookingVia: "restaurant" })
      .where(eq(schema.branches.id, branchId));
  });

  it("answers /chatid only for platform admins and silently ignores non-admins", async () => {
    expect(await handleUpdate(deps, groupText(1301, -100888999, "/chatid", "Ops Group"))).toBe("ignored");
    expect(log).toHaveLength(0);

    await db.insert(schema.users).values({ name: "Admin", telegramId: 1302, locale: "uz", isPlatformAdmin: true });
    expect(await handleUpdate(deps, groupText(1302, -100888999, "/chatid@joyband_uz_bot", "Ops Group"))).toBe("message");
    expect(log.at(-1)?.text).toContain("<code>-100888999</code>");
    expect(log.at(-1)?.text).toContain("Ops Group");
  });

  it("allows backup confirm in the central Joyband ops group and blocks double-tap in the restaurant group", async () => {
    const prevOps = process.env.TELEGRAM_STAFF_CHAT_ID;
    const OPS_CHAT = -100777666;
    process.env.TELEGRAM_STAFF_CHAT_ID = String(OPS_CHAT);
    try {
      const [guest] = await db
        .insert(schema.guests)
        .values({ restaurantId, branchId, name: "Backup Guest", phone: "+998901234999" })
        .returning();
      const booking = await createBooking(db, {
        branchId,
        guestId: guest.id,
        partySize: 2,
        startsAt: START,
        status: "requested",
        source: "web",
        tableId: tableIds[0],
        now: NOW,
      });

      // Confirm from central Joyband ops group.
      await handleUpdate(deps, press(1401, `bk:c:${booking.id}`, OPS_CHAT, "Backup request"));
      expect(await bookingStatus(booking.id)).toBe("confirmed");

      // Second tap from restaurant group sees already-handled.
      await handleUpdate(deps, press(1402, `bk:c:${booking.id}`, STAFF_CHAT, "Branch request"));
      expect(log.filter((l) => l.method === "answer").at(-1)?.text).toContain(t("ru", "staffAlready"));
    } finally {
      if (prevOps === undefined) delete process.env.TELEGRAM_STAFF_CHAT_ID;
      else process.env.TELEGRAM_STAFF_CHAT_ID = prevOps;
    }
  });
});
