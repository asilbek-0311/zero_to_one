import { describe, expect, it } from "vitest";
import { notificationPayloadSchema, type NotificationPayloadInput } from "./payload";
import { escapeHtml, formatWhen, guestCount, renderNotification } from "./templates";

const BOOKING_ID = "0b5e8f0c-7a39-4a3a-9b1e-2f6f1d2c3a4b";
// 2027-01-15 19:00 in Tashkent (UTC+5).
const STARTS_AT = "2027-01-15T14:00:00.000Z";

const summary = {
  bookingId: BOOKING_ID,
  restaurantName: "Plov & <Co>",
  branchName: "Chilonzor",
  startsAt: STARTS_AT,
  partySize: 4,
  tableLabel: "7",
};

const render = (input: NotificationPayloadInput) => renderNotification(notificationPayloadSchema.parse(input));

describe("escapeHtml", () => {
  it("escapes the characters Telegram HTML mode requires", () => {
    expect(escapeHtml(`<b>"Tom" & 'Jerry'</b>`)).toBe("&lt;b&gt;&quot;Tom&quot; &amp; 'Jerry'&lt;/b&gt;");
  });

  it("leaves plain text alone", () => {
    expect(escapeHtml("Ali Valiyev")).toBe("Ali Valiyev");
  });
});

describe("formatWhen", () => {
  it("shows Tashkent local time in Uzbek", () => {
    expect(formatWhen(STARTS_AT, "uz")).toBe("15-yanvar, 19:00");
  });

  it("shows Tashkent local time in Russian with the genitive month", () => {
    expect(formatWhen(STARTS_AT, "ru")).toBe("15 января, 19:00");
  });
});

describe("guestCount", () => {
  it.each([
    [1, "1 гость"],
    [2, "2 гостя"],
    [4, "4 гостя"],
    [5, "5 гостей"],
    [11, "11 гостей"],
    [12, "12 гостей"],
    [21, "21 гость"],
    [22, "22 гостя"],
  ])("pluralises %i in Russian", (n, expected) => {
    expect(guestCount(n, "ru")).toBe(expected);
  });

  it("uses one form in Uzbek", () => {
    expect(guestCount(3, "uz")).toBe("3 kishi");
  });
});

describe("renderNotification", () => {
  it("escapes user-supplied text in staff requests", () => {
    const message = render({
      kind: "booking_requested",
      locale: "ru",
      data: { ...summary, guestName: "<script>alert(1)</script>", note: "a & b", guestPhone: "+998901234567" },
    });
    expect(message.parseMode).toBe("HTML");
    expect(message.text).not.toContain("<script>");
    expect(message.text).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(message.text).toContain("a &amp; b");
    expect(message.text).toContain("Plov &amp; &lt;Co&gt;");
    expect(message.text).toContain("+998901234567");
  });

  it("adds Confirm and Decline buttons with booking callback data", () => {
    const message = render({ kind: "booking_requested", locale: "uz", data: summary });
    const buttons = message.replyMarkup?.inline_keyboard.flat() ?? [];
    expect(buttons.map((b) => b.callback_data)).toEqual([`bk:c:${BOOKING_ID}`, `bk:d:${BOOKING_ID}`]);
    expect(buttons.map((b) => b.text)).toEqual(["Tasdiqlash", "Rad etish"]);
    for (const b of buttons) expect(new TextEncoder().encode(b.callback_data).length).toBeLessThanOrEqual(64);
  });

  it("labels staff buttons in Russian", () => {
    const message = render({ kind: "booking_requested", locale: "ru", data: summary });
    expect(message.replyMarkup?.inline_keyboard.flat().map((b) => b.text)).toEqual(["Подтвердить", "Отклонить"]);
  });

  it("adds Keep and Cancel buttons to reminders", () => {
    const message = render({ kind: "booking_reminder", locale: "ru", data: summary });
    const buttons = message.replyMarkup?.inline_keyboard.flat() ?? [];
    expect(buttons.map((b) => b.callback_data)).toEqual([`bk:k:${BOOKING_ID}`, `bk:x:${BOOKING_ID}`]);
    expect(message.text).toContain("15 января, 19:00");
  });

  it("renders a reschedule notice with the new and previous time plus Keep/Cancel", () => {
    const data = { ...summary, previousStartsAt: "2027-01-15T12:00:00.000Z" };
    const ru = render({ kind: "booking_rescheduled", locale: "ru", data });
    const uz = render({ kind: "booking_rescheduled", locale: "uz", data });
    expect(ru.text).toContain("Время брони изменено");
    expect(ru.text).toContain("15 января, 19:00");
    expect(ru.text).toContain("Было: 15 января, 17:00");
    expect(uz.text).toContain("Bron vaqti o'zgartirildi");
    expect(uz.text).toContain("Oldingi vaqt: 15-yanvar, 17:00");
    const buttons = ru.replyMarkup?.inline_keyboard.flat() ?? [];
    expect(buttons.map((b) => b.callback_data)).toEqual([`bk:k:${BOOKING_ID}`, `bk:x:${BOOKING_ID}`]);
  });

  it.each(["booking_confirmed", "booking_declined", "booking_cancelled"] as const)(
    "renders %s in both locales without buttons",
    (kind) => {
      const uz = render({ kind, locale: "uz", data: summary });
      const ru = render({ kind, locale: "ru", data: summary });
      expect(uz.text).not.toBe(ru.text);
      expect(uz.replyMarkup).toBeUndefined();
      expect(ru.text).toContain("Plov &amp; &lt;Co&gt;");
    },
  );

  it("asks staff to mark the table clean, in both locales, with the table and one button", () => {
    const uz = render({ kind: "table_cleaning", locale: "uz", data: { ...summary, tableLabel: "T<3>" } });
    const ru = render({ kind: "table_cleaning", locale: "ru", data: summary });
    expect(uz.text).toContain("Stol tozalanmoqda");
    expect(uz.text).toContain("Stol: T&lt;3&gt;");
    expect(ru.text).toContain("Стол убирают");
    expect(ru.text).toContain("Plov &amp; &lt;Co&gt;");
    for (const [message, label] of [
      [uz, "Stol toza"],
      [ru, "Стол чист"],
    ] as const) {
      const buttons = message.replyMarkup?.inline_keyboard.flat() ?? [];
      expect(buttons).toEqual([{ text: label, callback_data: `bk:t:${BOOKING_ID}` }]);
    }
  });

  it("thanks the guest with a Book again link button only when a URL is known", () => {
    const url = "https://joyband.uz/ru/r/plov";
    const ru = render({ kind: "visit_thanks", locale: "ru", data: { ...summary, bookAgainUrl: url } });
    expect(ru.text).toContain("Спасибо, что были у нас!");
    expect(ru.text).toContain("Plov &amp; &lt;Co&gt;");
    expect(ru.replyMarkup?.inline_keyboard.flat()).toEqual([{ text: "Забронировать снова", url }]);

    const uz = render({ kind: "visit_thanks", locale: "uz", data: summary });
    expect(uz.text).toContain("Tashrifingiz uchun rahmat!");
    expect(uz.replyMarkup).toBeUndefined();
  });

  it("rejects a non-http thank-you link", () => {
    const parsed = notificationPayloadSchema.safeParse({ kind: "visit_thanks", data: { ...summary, bookAgainUrl: "javascript:alert(1)" } });
    expect(parsed.success).toBe(false);
  });

  it("tells staff when a guest cancels", () => {
    const message = render({ kind: "booking_cancelled", locale: "ru", data: { ...summary, audience: "staff" } });
    expect(message.text).toContain("Гость отменил бронь");
  });

  it("notifies staff without buttons when a booking is auto-confirmed", () => {
    const uz = render({
      kind: "booking_confirmed",
      locale: "uz",
      data: { ...summary, audience: "staff", guestName: "Aziza <3", guestPhone: "+998901234567", occasion: "Birthday", note: "window" },
    });
    expect(uz.replyMarkup).toBeUndefined();
    expect(uz.text).toContain("Yangi bron (avtotasdiqlangan)");
    expect(uz.text).toContain("Aziza &lt;3");
    expect(uz.text).toContain("+998901234567");
    expect(uz.text).toContain("window");

    const ru = render({ kind: "booking_confirmed", locale: "ru", data: { ...summary, audience: "staff" } });
    expect(ru.replyMarkup).toBeUndefined();
    expect(ru.text).toContain("Новая бронь (автоподтверждена)");
  });

  it("defaults to Uzbek when no locale is given", () => {
    const message = render({ kind: "booking_confirmed", data: summary });
    expect(message.text).toContain("Bron tasdiqlandi");
  });

  it("attaches a Mini App Open ticket button on guest confirmation and reminder when ticketUrl is present", () => {
    const ticketUrl = "https://joyband.uz/uz/me?tgwa=1";
    const confirmed = render({ kind: "booking_confirmed", locale: "uz", data: { ...summary, ticketUrl } });
    expect(confirmed.replyMarkup?.inline_keyboard).toEqual([[{ text: "Bronni ochish", web_app: { url: ticketUrl } }]]);

    const reminder = render({ kind: "booking_reminder", locale: "ru", data: { ...summary, ticketUrl } });
    expect(reminder.replyMarkup?.inline_keyboard).toEqual([
      [
        { text: "Приду", callback_data: `bk:k:${BOOKING_ID}` },
        { text: "Отменить", callback_data: `bk:x:${BOOKING_ID}` },
      ],
      [{ text: "Открыть бронь", web_app: { url: ticketUrl } }],
    ]);
  });

  it("rejects non-https ticketUrl values", () => {
    const parsed = notificationPayloadSchema.safeParse({
      kind: "booking_confirmed",
      data: { ...summary, ticketUrl: "http://localhost:3000/uz/me?tgwa=1" },
    });
    expect(parsed.success).toBe(false);
  });
});
