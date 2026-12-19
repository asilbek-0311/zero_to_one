import { TZDate } from "@date-fns/tz";
import type { InlineKeyboardMarkup } from "@/lib/telegram/bot-api";
import { TIMEZONE } from "@/lib/time";
import type { BookingSummary, MessageLocale, NotificationPayload } from "./payload";

export interface RenderedMessage {
  text: string;
  parseMode: "HTML";
  replyMarkup?: InlineKeyboardMarkup;
}

/** Callback data handled by the bot webhook. Max 64 bytes; a uuid fits. */
export const callbackData = {
  staffConfirm: (bookingId: string) => `bk:c:${bookingId}`,
  staffDecline: (bookingId: string) => `bk:d:${bookingId}`,
  guestKeep: (bookingId: string) => `bk:k:${bookingId}`,
  guestCancel: (bookingId: string) => `bk:x:${bookingId}`,
  staffTableCleaned: (bookingId: string) => `bk:t:${bookingId}`,
} as const;

/** Escape text for Telegram `parse_mode: HTML`. */
export function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const MONTHS: Record<MessageLocale, readonly string[]> = {
  uz: ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentyabr", "oktyabr", "noyabr", "dekabr"],
  ru: ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"],
};

/** "15-yanvar, 19:00" / "15 января, 19:00" in Tashkent time. */
export function formatWhen(iso: string, locale: MessageLocale): string {
  const local = new TZDate(new Date(iso).getTime(), TIMEZONE);
  const day = local.getDate();
  const month = MONTHS[locale][local.getMonth()];
  const time = `${String(local.getHours()).padStart(2, "0")}:${String(local.getMinutes()).padStart(2, "0")}`;
  return locale === "uz" ? `${day}-${month}, ${time}` : `${day} ${month}, ${time}`;
}

export function guestCount(n: number, locale: MessageLocale): string {
  if (locale === "uz") return `${n} kishi`;
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} гость`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} гостя`;
  return `${n} гостей`;
}

const COPY = {
  uz: {
    requestTitle: "Yangi bron so'rovi",
    when: "Vaqt",
    guests: "Mehmonlar",
    table: "Stol",
    name: "Ism",
    phone: "Telefon",
    branchPhone: "Restoran telefoni",
    backupCopy: "Nusxa: restoran guruhiga ham yuborildi",
    occasion: "Sabab",
    note: "Izoh",
    address: "Manzil",
    confirm: "Tasdiqlash",
    decline: "Rad etish",
    confirmedTitle: "Bron tasdiqlandi",
    autoConfirmedTitle: "Yangi bron (avtotasdiqlangan)",
    confirmedBody: "Sizni kutamiz!",
    declinedTitle: "Bron qabul qilinmadi",
    declinedBody: "Afsuski, restoran bu vaqtga bronni qabul qila olmaydi. Boshqa vaqtni tanlab ko'ring.",
    cancelledTitle: "Bron bekor qilindi",
    cancelledByGuest: "Mehmon bronni bekor qildi",
    reminderTitle: "Eslatma: bron",
    reminderBody: "Rejangiz o'zgargan bo'lsa, iltimos, bronni bekor qiling.",
    rescheduledTitle: "Bron vaqti o'zgartirildi",
    rescheduledBody: "Restoran broningiz vaqtini o'zgartirdi. Yangi vaqt to'g'ri kelmasa, bronni bekor qiling.",
    previousTime: "Oldingi vaqt",
    keep: "Kelaman",
    cancel: "Bekor qilish",
    cleaningTitle: "Stol tozalanmoqda",
    cleaningBody: "Tozalangach, tugmani bosing.",
    tableCleaned: "Stol toza",
    thanksTitle: "Tashrifingiz uchun rahmat!",
    thanksBody: "Umid qilamizki, sizga yoqdi. Yana kutib qolamiz!",
    bookAgain: "Yana bron qilish",
    openTicket: "Bronni ochish",
  },
  ru: {
    requestTitle: "Новая заявка на бронь",
    when: "Время",
    guests: "Гостей",
    table: "Стол",
    name: "Имя",
    phone: "Телефон",
    branchPhone: "Телефон ресторана",
    backupCopy: "Копия: отправлено и в группу ресторана",
    occasion: "Повод",
    note: "Комментарий",
    address: "Адрес",
    confirm: "Подтвердить",
    decline: "Отклонить",
    confirmedTitle: "Бронь подтверждена",
    autoConfirmedTitle: "Новая бронь (автоподтверждена)",
    confirmedBody: "Ждём вас!",
    declinedTitle: "Бронь не принята",
    declinedBody: "К сожалению, ресторан не может принять бронь на это время. Попробуйте выбрать другое время.",
    cancelledTitle: "Бронь отменена",
    cancelledByGuest: "Гость отменил бронь",
    reminderTitle: "Напоминание о брони",
    reminderBody: "Если планы изменились, пожалуйста, отмените бронь.",
    rescheduledTitle: "Время брони изменено",
    rescheduledBody: "Ресторан изменил время вашей брони. Если новое время не подходит, отмените бронь.",
    previousTime: "Было",
    keep: "Приду",
    cancel: "Отменить",
    cleaningTitle: "Стол убирают",
    cleaningBody: "Когда стол будет чистым, нажмите кнопку.",
    tableCleaned: "Стол чист",
    thanksTitle: "Спасибо, что были у нас!",
    thanksBody: "Надеемся, вам понравилось. Будем рады видеть вас снова!",
    bookAgain: "Забронировать снова",
    openTicket: "Открыть бронь",
  },
} as const satisfies Record<MessageLocale, Record<string, string>>;

type Copy = (typeof COPY)[MessageLocale];

function venue(data: BookingSummary): string {
  const { restaurantName, branchName } = data;
  const label = branchName && branchName !== restaurantName ? `${restaurantName} (${branchName})` : restaurantName;
  return `<b>${escapeHtml(label)}</b>`;
}

function line(label: string, value: string | undefined): string[] {
  return value ? [`${label}: ${escapeHtml(value)}`] : [];
}

/** Venue, date and party for guest-facing messages. */
function guestSummary(data: BookingSummary, copy: Copy, locale: MessageLocale): string[] {
  return [
    venue(data),
    `${escapeHtml(formatWhen(data.startsAt, locale))} · ${escapeHtml(guestCount(data.partySize, locale))}`,
    ...line(copy.address, data.address),
  ];
}

function inline(...buttons: [string, string][]): InlineKeyboardMarkup {
  return { inline_keyboard: [buttons.map(([text, data]) => ({ text, callback_data: data }))] };
}

const join = (lines: string[]) => lines.join("\n");

function staffDetails(
  d: Extract<NotificationPayload, { kind: "booking_requested" }>["data"],
  copy: Copy,
  locale: MessageLocale,
): string[] {
  return [
    venue(d),
    ...line(copy.when, formatWhen(d.startsAt, locale)),
    ...line(copy.guests, String(d.partySize)),
    ...line(copy.table, d.tableLabel),
    ...line(copy.name, d.guestName),
    ...line(copy.phone, d.guestPhone),
    ...line(copy.branchPhone, d.branchPhone),
    ...line(copy.occasion, d.occasion),
    ...line(copy.note, d.note),
    ...(d.isBackup ? ["", `<i>${copy.backupCopy}</i>`] : []),
  ];
}

export function renderNotification(payload: NotificationPayload): RenderedMessage {
  const { locale } = payload;
  const copy = COPY[locale];

  switch (payload.kind) {
    case "booking_requested": {
      const d = payload.data;
      return {
        parseMode: "HTML",
        text: join([`<b>${copy.requestTitle}</b>`, ...staffDetails(d, copy, locale)]),
        replyMarkup: inline(
          [copy.confirm, callbackData.staffConfirm(d.bookingId)],
          [copy.decline, callbackData.staffDecline(d.bookingId)],
        ),
      };
    }
    case "booking_confirmed":
      if (payload.data.audience === "staff") {
        return {
          parseMode: "HTML",
          text: join([`<b>${copy.autoConfirmedTitle}</b>`, ...staffDetails(payload.data, copy, locale)]),
        };
      }
      return {
        parseMode: "HTML",
        text: join([`<b>${copy.confirmedTitle}</b>`, ...guestSummary(payload.data, copy, locale), "", copy.confirmedBody]),
        ...(payload.data.ticketUrl
          ? { replyMarkup: { inline_keyboard: [[{ text: copy.openTicket, web_app: { url: payload.data.ticketUrl } }]] } }
          : {}),
      };
    case "booking_declined":
      return {
        parseMode: "HTML",
        text: join([`<b>${copy.declinedTitle}</b>`, ...guestSummary(payload.data, copy, locale), "", copy.declinedBody]),
      };
    case "booking_cancelled": {
      const title = payload.data.audience === "staff" ? copy.cancelledByGuest : copy.cancelledTitle;
      return {
        parseMode: "HTML",
        text: join([`<b>${title}</b>`, ...guestSummary(payload.data, copy, locale), ...line(copy.table, payload.data.tableLabel)]),
      };
    }
    case "booking_reminder":
      return {
        parseMode: "HTML",
        text: join([`<b>${copy.reminderTitle}</b>`, ...guestSummary(payload.data, copy, locale), "", copy.reminderBody]),
        replyMarkup: {
          inline_keyboard: [
            [
              { text: copy.keep, callback_data: callbackData.guestKeep(payload.data.bookingId) },
              { text: copy.cancel, callback_data: callbackData.guestCancel(payload.data.bookingId) },
            ],
            ...(payload.data.ticketUrl ? [[{ text: copy.openTicket, web_app: { url: payload.data.ticketUrl } }]] : []),
          ],
        },
      };
    case "table_cleaning": {
      const d = payload.data;
      return {
        parseMode: "HTML",
        text: join([
          `<b>${copy.cleaningTitle}</b>`,
          venue(d),
          ...line(copy.table, d.tableLabel),
          "",
          copy.cleaningBody,
        ]),
        replyMarkup: inline([copy.tableCleaned, callbackData.staffTableCleaned(d.bookingId)]),
      };
    }
    case "visit_thanks": {
      const d = payload.data;
      return {
        parseMode: "HTML",
        text: join([`<b>${copy.thanksTitle}</b>`, venue(d), "", copy.thanksBody]),
        ...(d.bookAgainUrl
          ? { replyMarkup: { inline_keyboard: [[{ text: copy.bookAgain, url: d.bookAgainUrl }]] } }
          : {}),
      };
    }
    case "booking_rescheduled": {
      const d = payload.data;
      const previous = d.previousStartsAt ? formatWhen(d.previousStartsAt, locale) : undefined;
      return {
        parseMode: "HTML",
        text: join([
          `<b>${copy.rescheduledTitle}</b>`,
          ...guestSummary(d, copy, locale),
          ...line(copy.previousTime, previous),
          "",
          copy.rescheduledBody,
        ]),
        replyMarkup: inline([copy.keep, callbackData.guestKeep(d.bookingId)], [copy.cancel, callbackData.guestCancel(d.bookingId)]),
      };
    }
  }
}
