import type { BookingStatus } from "@/db/schema/enums";
import type { Role } from "@/lib/auth/permissions";
import type { MessageLocale } from "@/lib/notifications/payload";
import { MAX_ACTIVE_FUTURE_BOOKINGS_PER_BRANCH } from "@/lib/bookings/limits";
import { escapeHtml, formatWhen, guestCount } from "@/lib/notifications/templates";

/**
 * Bot replies in Uzbek (Latin) and Russian, for `parse_mode: HTML`. Every
 * dynamic value goes through escapeHtml; static copy contains no markup
 * except the tags written here.
 */

export interface DraftView {
  restaurantName: string;
  branchName: string;
  /** ISO instant, shown in Tashkent time. */
  startsAt: string;
  partySize: number;
  guestName?: string | null;
  occasion?: string | null;
}

export interface UpcomingView extends DraftView {
  status: BookingStatus;
}

const COPY = {
  uz: {
    welcome: "Assalomu alaykum! Joyband orqali Toshkentdagi restoranlarda stol band qiling.",
    welcomeHint: "Buyruqlar: /my — bronlarim, /help — yordam.",
    openSite: "Saytni ochish",
    openApp: "Joyband'ni ochish",
    openAppHint: "Ilovada stol tanlang — ro'yxatdan o'tish shart emas.",
    loginPrompt: "Brauzerda Joyband'ga kirishni tasdiqlaysizmi?",
    loginWarning: "Agar bu havolani o'zingiz ochmagan bo'lsangiz, «Bekor qilish»ni bosing.",
    loginDone: "Tayyor! Brauzerga qayting.",
    loginCancelled: "Kirish bekor qilindi.",
    linkExpired: "Havola eskirgan yoki allaqachon ishlatilgan. Saytda qaytadan boshlang.",
    confirm: "Tasdiqlash",
    cancel: "Bekor qilish",
    askContact: "Bronni tasdiqlash uchun telefon raqamingizni yuboring. Pastdagi tugmani bosing.",
    shareContact: "Raqamni yuborish",
    contactNotOwn: "Iltimos, o'zingizning raqamingizni pastdagi tugma orqali yuboring.",
    phoneInUse: "Bu raqam boshqa Joyband akkauntiga bog'langan. Yordam uchun restoranga qo'ng'iroq qiling.",
    phoneInvalid: "Raqamni tanib bo'lmadi. Qaytadan urinib ko'ring.",
    phoneSaved: "Raqam saqlandi.",
    draftTitle: "Bronni tasdiqlaysizmi?",
    name: "Ism",
    occasion: "Sabab",
    requested: "So'rov restoranga yuborildi. Tasdiqlashsa, shu yerda xabar beramiz.",
    confirmed: "Bron tasdiqlandi! Sizni kutamiz.",
    slotTaken: "Afsuski, bu vaqt band bo'lib qoldi. Saytda boshqa vaqtni tanlang.",
    bookingLimitTemplate: "Bu filialda bir vaqtda ko'pi bilan {max} ta faol bron bo'lishi mumkin.",
    notPending: "Bu bron endi faol emas.",
    draftCancelled: "Bron bekor qilindi.",
    staffConfirmed: "Tasdiqlandi",
    staffDeclined: "Rad etildi",
    staffBy: "kim tomonidan",
    staffNotAllowed: "Sizda bu bron uchun ruxsat yo'q.",
    staffAlready: "Bu bron allaqachon ko'rib chiqilgan",
    tableCleanedDone: "Stol toza",
    tableAlreadyDone: "Allaqachon bajarilgan",
    tableNotCleaning: "Bu stol hozir tozalanmayapti",
    keepAck: "Rahmat! Sizni kutamiz.",
    cancelDone: "Bron bekor qilindi. Restoranga xabar berdik.",
    cancelTooLate: "Bekor qilish muddati o'tdi. Iltimos, restoranga qo'ng'iroq qiling",
    notYours: "Bu bron sizga tegishli emas.",
    cannotCancel: "Bu bronni bekor qilib bo'lmaydi.",
    myTitle: "Yaqin bronlaringiz",
    myEmpty: "Sizda yaqin bronlar yo'q.",
    inviteTitle: "Xodim sifatida taklif",
    inviteRole: "Lavozim",
    inviteBranches: "Filiallar",
    inviteAllBranches: "Barcha filiallar",
    inviteAccept: "Qabul qilish",
    inviteAccepted: "Tayyor! Siz jamoaga qo'shildingiz.",
    inviteOpenAdmin: "Admin panelni ochish",
    inviteDeclined: "Taklif rad etildi.",
    inviteInvalid: "Taklif havolasi eskirgan, bekor qilingan yoki allaqachon ishlatilgan.",
    inviteDisabledMember:
      "Bu restoranda kirishingiz o'chirilgan va bu taklif lavozimingizni pasaytiradi. Restoran egasidan kirishingizni qayta yoqishini so'rang.",
    groupConnectPrivateOnly:
      "Bu havolani Telegram guruhi ichida oching — botni restoran guruhiga qo'shing.",
    groupConnectInvalid:
      "Guruhni ulash havolasi eskirgan yoki allaqachon ishlatilgan. Admin panelda yangisini yarating.",
    groupConnectNotAllowed:
      "Guruhni ulash uchun restoran egasi, menejeri yoki Joyband administratori bo'lishingiz kerak.",
    groupConnectedTitle: "Guruh ulandi",
    groupConnectedBody:
      "Endi yangi bron so'rovlari shu guruhga keladi — shu yerning o'zida tasdiqlash yoki rad etishingiz mumkin.",
    groupTestTitle: "Sinov xabari",
    groupTestBody:
      "Bu guruh Joyband'ga muvaffaqiyatli ulangan. Yangi bron so'rovlari shu yerga keladi.",
    chatIdLabel: "Guruh ID",
    error: "Nimadir xato ketdi. Birozdan keyin qayta urinib ko'ring.",
    role: {
      owner: "Egasi",
      manager: "Menejer",
      host: "Administrator",
    },
    status: {
      pending: "tasdiq kutilmoqda",
      requested: "restoran javobini kutmoqda",
      confirmed: "tasdiqlangan",
      declined: "rad etilgan",
      seated: "joylashgan",
      clearing: "stol tozalanmoqda",
      completed: "yakunlangan",
      cancelled: "bekor qilingan",
      no_show: "kelmadi",
      expired: "muddati o'tgan",
    },
  },
  ru: {
    welcome: "Здравствуйте! Бронируйте столики в ресторанах Ташкента через Joyband.",
    welcomeHint: "Команды: /my — мои брони, /help — помощь.",
    openSite: "Открыть сайт",
    openApp: "Открыть Joyband",
    openAppHint: "Выберите столик в приложении — регистрация не нужна.",
    loginPrompt: "Войти в Joyband в браузере?",
    loginWarning: "Если вы не открывали эту ссылку сами, нажмите «Отмена».",
    loginDone: "Готово! Вернитесь в браузер.",
    loginCancelled: "Вход отменён.",
    linkExpired: "Ссылка устарела или уже использована. Начните заново на сайте.",
    confirm: "Подтвердить",
    cancel: "Отмена",
    askContact: "Чтобы подтвердить бронь, отправьте свой номер телефона кнопкой ниже.",
    shareContact: "Отправить номер",
    contactNotOwn: "Пожалуйста, отправьте свой номер кнопкой ниже.",
    phoneInUse: "Этот номер привязан к другому аккаунту Joyband. Позвоните в ресторан для помощи.",
    phoneInvalid: "Не удалось распознать номер. Попробуйте ещё раз.",
    phoneSaved: "Номер сохранён.",
    draftTitle: "Подтвердить бронь?",
    name: "Имя",
    occasion: "Повод",
    requested: "Заявка отправлена в ресторан. Напишем здесь, когда её подтвердят.",
    confirmed: "Бронь подтверждена! Ждём вас.",
    slotTaken: "К сожалению, это время уже заняли. Выберите другое время на сайте.",
    bookingLimitTemplate: "В этом филиале может быть не больше {max} активных броней одновременно.",
    notPending: "Эта бронь уже не активна.",
    draftCancelled: "Бронь отменена.",
    staffConfirmed: "Подтверждено",
    staffDeclined: "Отклонено",
    staffBy: "кем",
    staffNotAllowed: "У вас нет доступа к этой брони.",
    staffAlready: "Эта бронь уже обработана",
    tableCleanedDone: "Стол чист",
    tableAlreadyDone: "Уже сделано",
    tableNotCleaning: "Этот стол сейчас не убирают",
    keepAck: "Спасибо! Ждём вас.",
    cancelDone: "Бронь отменена. Мы сообщили ресторану.",
    cancelTooLate: "Отменить онлайн уже нельзя. Пожалуйста, позвоните в ресторан",
    notYours: "Это не ваша бронь.",
    cannotCancel: "Эту бронь нельзя отменить.",
    myTitle: "Ваши ближайшие брони",
    myEmpty: "У вас нет предстоящих броней.",
    inviteTitle: "Приглашение в команду",
    inviteRole: "Роль",
    inviteBranches: "Филиалы",
    inviteAllBranches: "Все филиалы",
    inviteAccept: "Принять",
    inviteAccepted: "Готово! Вы добавлены в команду.",
    inviteOpenAdmin: "Открыть панель управления",
    inviteDeclined: "Приглашение отклонено.",
    inviteInvalid: "Ссылка приглашения устарела, отозвана или уже использована.",
    inviteDisabledMember:
      "Ваш доступ в этом ресторане отключён, а это приглашение понизило бы вашу роль. Попросите владельца снова включить доступ.",
    groupConnectPrivateOnly:
      "Откройте эту ссылку в группе Telegram — добавьте бота в группу ресторана.",
    groupConnectInvalid:
      "Ссылка для подключения группы устарела или уже использована. Создайте новую в панели управления.",
    groupConnectNotAllowed:
      "Подключать группу может только владелец, менеджер ресторана или администратор Joyband.",
    groupConnectedTitle: "Группа подключена",
    groupConnectedBody:
      "Теперь новые заявки на бронь будут приходить сюда — подтверждать или отклонять их можно прямо в этом чате.",
    groupTestTitle: "Тестовое сообщение",
    groupTestBody:
      "Эта группа успешно подключена к Joyband. Новые заявки на бронь будут приходить сюда.",
    chatIdLabel: "ID группы",
    error: "Что-то пошло не так. Попробуйте чуть позже.",
    role: {
      owner: "Владелец",
      manager: "Менеджер",
      host: "Хостес",
    },
    status: {
      pending: "ждёт подтверждения",
      requested: "ждёт ответа ресторана",
      confirmed: "подтверждена",
      declined: "отклонена",
      seated: "гости за столом",
      clearing: "стол убирают",
      completed: "завершена",
      cancelled: "отменена",
      no_show: "гость не пришёл",
      expired: "истекла",
    },
  },
} as const satisfies Record<MessageLocale, Record<string, unknown>>;

type SimpleKey = { [K in keyof (typeof COPY)["uz"]]: (typeof COPY)["uz"][K] extends string ? K : never }[keyof (typeof COPY)["uz"]];

/** A fixed line of copy (contains no user data). */
export function t(locale: MessageLocale, key: SimpleKey): string {
  return COPY[locale][key];
}

/** Per-branch active booking limit, with the number taken from the shared constant. */
export function bookingLimitText(locale: MessageLocale): string {
  return COPY[locale].bookingLimitTemplate.replace("{max}", String(MAX_ACTIVE_FUTURE_BOOKINGS_PER_BRANCH));
}

export function statusLabel(locale: MessageLocale, status: BookingStatus): string {
  return COPY[locale].status[status];
}

function venue(view: Pick<DraftView, "restaurantName" | "branchName">): string {
  const { restaurantName, branchName } = view;
  const label = branchName && branchName !== restaurantName ? `${restaurantName} (${branchName})` : restaurantName;
  return `<b>${escapeHtml(label)}</b>`;
}

function whenAndParty(view: DraftView, locale: MessageLocale): string {
  return `${escapeHtml(formatWhen(view.startsAt, locale))} · ${escapeHtml(guestCount(view.partySize, locale))}`;
}

export function welcomeText(locale: MessageLocale, siteUrl: string | undefined, withAppButton = false): string {
  const c = COPY[locale];
  const link = siteUrl ? [`<a href="${escapeHtml(siteUrl)}">${c.openSite}</a>`] : [];
  const hint = withAppButton ? [c.openAppHint] : [];
  return [c.welcome, ...hint, "", c.welcomeHint, ...link].join("\n");
}

export function openAppLabel(locale: MessageLocale): string {
  return COPY[locale].openApp;
}

export function loginPromptText(locale: MessageLocale): string {
  const c = COPY[locale];
  return `<b>${c.loginPrompt}</b>\n\n${c.loginWarning}`;
}

export function draftSummaryText(locale: MessageLocale, view: DraftView): string {
  const c = COPY[locale];
  return [
    `<b>${c.draftTitle}</b>`,
    "",
    venue(view),
    whenAndParty(view, locale),
    ...(view.guestName ? [`${c.name}: ${escapeHtml(view.guestName)}`] : []),
    ...(view.occasion ? [`${c.occasion}: ${escapeHtml(view.occasion)}`] : []),
  ].join("\n");
}

/** The draft summary with a closing line, used when editing the message after a tap. */
export function draftOutcomeText(locale: MessageLocale, view: DraftView, outcome: string): string {
  return [venue(view), whenAndParty(view, locale), "", escapeHtml(outcome)].join("\n");
}

export function upcomingListText(locale: MessageLocale, items: readonly UpcomingView[]): string {
  const c = COPY[locale];
  if (items.length === 0) return c.myEmpty;
  const blocks = items.map((item) =>
    [venue(item), whenAndParty(item, locale), `<i>${escapeHtml(statusLabel(locale, item.status))}</i>`].join("\n"),
  );
  return [`<b>${c.myTitle}</b>`, "", blocks.join("\n\n")].join("\n");
}

/**
 * Staff message after Accept/Decline: the original text (Telegram gives it
 * back as plain text, so it is escaped) plus who did what.
 */
export function staffOutcomeText(
  locale: MessageLocale,
  originalText: string | undefined,
  outcome: "confirmed" | "declined",
  actorName: string,
): string {
  const c = COPY[locale];
  const label = outcome === "confirmed" ? c.staffConfirmed : c.staffDeclined;
  const original = originalText ? `${escapeHtml(originalText)}\n\n` : "";
  return `${original}<b>${label}</b> — ${escapeHtml(actorName)}`;
}

/** Staff message after "Table cleaned": the original text plus who tapped. */
export function tableCleanedOutcomeText(locale: MessageLocale, originalText: string | undefined, actorName: string): string {
  const original = originalText ? `${escapeHtml(originalText)}\n\n` : "";
  return `${original}<b>${COPY[locale].tableCleanedDone}</b> — ${escapeHtml(actorName)}`;
}

export function staffAlreadyHandledText(locale: MessageLocale, status: BookingStatus): string {
  return `${COPY[locale].staffAlready}: ${statusLabel(locale, status)}`;
}

/** Plain text (callback answers are not parsed as HTML). */
export function cancelTooLateText(locale: MessageLocale, branchPhone: string | null): string {
  const base = COPY[locale].cancelTooLate;
  return branchPhone ? `${base}: ${branchPhone}` : `${base}.`;
}

export function invitePromptText(
  locale: MessageLocale,
  invite: { restaurantName: string; role: Role; branchNames: readonly string[] },
): string {
  const c = COPY[locale];
  const branches = invite.branchNames.length > 0 ? invite.branchNames.join(", ") : c.inviteAllBranches;
  return [
    `<b>${c.inviteTitle}</b>`,
    "",
    `<b>${escapeHtml(invite.restaurantName)}</b>`,
    `${c.inviteRole}: ${escapeHtml(c.role[invite.role])}`,
    `${c.inviteBranches}: ${escapeHtml(branches)}`,
  ].join("\n");
}

export function inviteAcceptedText(
  locale: MessageLocale,
  invite: { restaurantName: string; role: Role },
  siteUrl: string | undefined,
): string {
  const c = COPY[locale];
  const adminUrl = siteUrl ? `${siteUrl.replace(/\/$/, "")}/admin` : undefined;
  const link = adminUrl ? ["", `<a href="${escapeHtml(adminUrl)}">${c.inviteOpenAdmin}</a>`] : [];
  return [
    `<b>${escapeHtml(invite.restaurantName)}</b>`,
    `${c.inviteRole}: ${escapeHtml(c.role[invite.role])}`,
    "",
    c.inviteAccepted,
    ...link,
  ].join("\n");
}

export function groupConnectedText(
  locale: MessageLocale,
  info: { restaurantName: string; branchName: string },
): string {
  const c = COPY[locale];
  return [`<b>${c.groupConnectedTitle}</b>`, venue(info), "", c.groupConnectedBody].join("\n");
}

export function groupTestAlertText(
  locale: MessageLocale,
  info: { restaurantName: string; branchName: string },
): string {
  const c = COPY[locale];
  return [`<b>${c.groupTestTitle}</b>`, venue(info), "", c.groupTestBody].join("\n");
}

export function chatIdReplyText(locale: MessageLocale, chatId: number, chatTitle: string | undefined): string {
  const c = COPY[locale];
  const titleLine = chatTitle ? [`<b>${escapeHtml(chatTitle)}</b>`] : [];
  return [...titleLine, `${c.chatIdLabel}: <code>${chatId}</code>`].join("\n");
}
