import { describe, expect, it } from "vitest";
import { generateToken } from "@/lib/auth/tokens";
import { botCallbackData, parseCallbackData, parseCommand, parseUpdate, routeStart } from "./update";

const ID = "3f1c2a4e-9b7d-4c1e-8a2b-0d9e8f7a6b5c";
const from = { id: 42, is_bot: false, first_name: "Ali", language_code: "ru" };

describe("parseUpdate", () => {
  it("parses a text message and drops unknown fields", () => {
    const update = parseUpdate({
      update_id: 1,
      message: { message_id: 5, from, chat: { id: 42, type: "private" }, date: 1, text: "/start", extra: true },
    });
    expect(update?.message?.text).toBe("/start");
    expect(update?.message).not.toHaveProperty("extra");
  });

  it("parses a contact and a callback query", () => {
    const contact = parseUpdate({
      update_id: 2,
      message: { message_id: 6, from, chat: { id: 42, type: "private" }, date: 1, contact: { phone_number: "998901234567", user_id: 42 } },
    });
    expect(contact?.message?.contact?.user_id).toBe(42);
    const cb = parseUpdate({
      update_id: 3,
      callback_query: { id: "q1", from, data: `bk:c:${ID}`, message: { message_id: 7, chat: { id: -100, type: "supergroup", title: "Bahor Staff" }, text: "x" } },
    });
    expect(cb?.callback_query?.message?.chat.id).toBe(-100);
    expect(cb?.callback_query?.message?.chat.title).toBe("Bahor Staff");
  });

  it("accepts updates we do not handle and rejects garbage", () => {
    expect(parseUpdate({ update_id: 4, edited_message: {} })).toEqual({ update_id: 4 });
    expect(parseUpdate({ message: {} })).toBeNull();
    expect(parseUpdate("nope")).toBeNull();
    expect(parseUpdate({ update_id: 5, callback_query: { id: "q", from, data: "x".repeat(65) } })).toBeNull();
  });
});

describe("parseCommand", () => {
  it("splits command and args, strips the bot mention", () => {
    expect(parseCommand("/start login_abc")).toEqual({ command: "start", args: "login_abc" });
    expect(parseCommand("/My@JoybandBot")).toEqual({ command: "my", args: "" });
    expect(parseCommand("hello")).toBeNull();
    expect(parseCommand(undefined)).toBeNull();
  });
});

describe("routeStart", () => {
  const token = generateToken();
  it("routes login, booking, group connect and staff invite payloads", () => {
    expect(routeStart(`login_${token}`)).toEqual({ kind: "login", token });
    expect(routeStart(`bk_${token}`)).toEqual({ kind: "booking", token });
    expect(routeStart(`grp_${token}`)).toEqual({ kind: "connect_group", token });
    expect(routeStart(`invite_${token}`)).toEqual({ kind: "invite", token });
  });
  it("routes the website's Open in Telegram payload to the Mini App welcome", () => {
    expect(routeStart("app")).toEqual({ kind: "app" });
    expect(routeStart("apps")).toEqual({ kind: "invalid" });
  });
  it("treats an empty payload as plain and junk as invalid", () => {
    expect(routeStart("")).toEqual({ kind: "plain" });
    expect(routeStart("login_short")).toEqual({ kind: "invalid" });
    expect(routeStart("invite_short")).toEqual({ kind: "invalid" });
    expect(routeStart("ref_campaign")).toEqual({ kind: "invalid" });
  });
});

describe("parseCallbackData", () => {
  const token = generateToken();
  it("parses booking actions", () => {
    expect(parseCallbackData(`bk:c:${ID}`)).toEqual({ ns: "bk", action: "confirm", bookingId: ID });
    expect(parseCallbackData(`bk:d:${ID}`)).toMatchObject({ action: "decline" });
    expect(parseCallbackData(`bk:k:${ID}`)).toMatchObject({ action: "keep" });
    expect(parseCallbackData(`bk:x:${ID}`)).toMatchObject({ action: "cancel" });
    expect(parseCallbackData(`bk:t:${ID}`)).toEqual({ ns: "bk", action: "cleaned", bookingId: ID });
  });
  it("round-trips the bot's own callback data within 64 bytes", () => {
    for (const data of [
      botCallbackData.loginConfirm(token),
      botCallbackData.loginCancel(),
      botCallbackData.draftConfirm(ID),
      botCallbackData.draftCancel(ID),
      botCallbackData.inviteAccept(ID),
      botCallbackData.inviteDecline(ID),
    ]) {
      expect(Buffer.byteLength(data)).toBeLessThanOrEqual(64);
      expect(parseCallbackData(data)).not.toBeNull();
    }
    expect(parseCallbackData(botCallbackData.loginConfirm(token))).toEqual({ ns: "lg", action: "confirm", token });
    expect(parseCallbackData(botCallbackData.draftCancel(ID))).toEqual({ ns: "bf", action: "cancel", linkId: ID });
    expect(parseCallbackData(botCallbackData.inviteAccept(ID))).toEqual({ ns: "iv", action: "accept", inviteId: ID });
    expect(parseCallbackData(botCallbackData.inviteDecline(ID))).toEqual({ ns: "iv", action: "decline", inviteId: ID });
  });
  it("rejects malformed data", () => {
    expect(parseCallbackData(undefined)).toBeNull();
    expect(parseCallbackData("bk:z:" + ID)).toBeNull();
    expect(parseCallbackData("bk:c:not-a-uuid")).toBeNull();
    expect(parseCallbackData(`bk:c:${ID}:extra`)).toBeNull();
    expect(parseCallbackData("lg:y:short")).toBeNull();
    expect(parseCallbackData("lg:n:x")).toBeNull();
    expect(parseCallbackData("bk:constructor:" + ID)).toBeNull();
  });
});
