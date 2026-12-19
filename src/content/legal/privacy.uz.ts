import { LEGAL_ENTITY as E } from "./entity";
import type { LegalDoc } from "./types";

// TODO(owner): fill in the legal entity placeholders in ./entity.ts and have the
// text reviewed by a lawyer before launch (docs/SPEC.md section 13).

export const privacyUz: LegalDoc = {
  title: "Maxfiylik siyosati",
  description:
    "Joyband stol band qilish xizmati qanday shaxsiy ma'lumotlarni yig'adi, nima uchun foydalanadi, kimlarga beradi va qancha muddat saqlaydi.",
  updatedLabel: "Oxirgi yangilanish",
  tocLabel: "Mundarija",
  related: { label: "Foydalanish shartlari" },
  intro: [
    "Joyband — Toshkentdagi restoranlarda stol band qilish xizmati (hozir sinov, ya'ni pilot bosqichida). Ushbu siyosat sizning ma'lumotlaringiz bilan nima sodir bo'lishini oddiy tilda tushuntiradi.",
    "Qisqacha: restoranlarni ro'yxatdan o'tmasdan ko'rishingiz mumkin. Stol band qilganingizda bronni Telegram orqali tasdiqlaysiz va telefon raqamingizni Telegram'ning \"kontaktni yuborish\" tugmasi orqali ulashasiz. Ma'lumotlaringizni sotmaymiz va reklama uchun ishlatmaymiz.",
  ],
  sections: [
    {
      id: "operator",
      heading: "Ma'lumotlar operatori kim",
      blocks: [
        {
          type: "p",
          text: `Shaxsiy ma'lumotlaringizni qayta ishlovchi tomon: ${E.name}, manzil: ${E.address}. Savollar uchun: ${E.email}.`,
        },
      ],
    },
    {
      id: "data",
      heading: "Qanday ma'lumotlarni yig'amiz",
      blocks: [
        {
          type: "p",
          text: "Saytda restoranlar va bo'sh vaqtlarni ko'rish uchun tizimga kirish talab qilinmaydi va bunda sizdan ism yoki telefon so'ralmaydi. Ma'lumotlar faqat bron qilish jarayonida yig'iladi:",
        },
        {
          type: "ul",
          items: [
            "ism (bron uchun ko'rsatganingiz yoki Telegram profilingizdagi ism);",
            "telefon raqami (Telegram'da \"kontaktni yuborish\" tugmasini bosganingizda);",
            "Telegram identifikatori (Telegram ID);",
            "bron tafsilotlari: restoran va filial, sana va vaqt, mehmonlar soni, stol, bron holati;",
            "siz yozgan izohlar (masalan, tilaklar yoki allergiya haqida). Iltimos, izohlarga ortiqcha maxfiy ma'lumot yozmang;",
            "texnik ma'lumotlar: IP-manzil va qurilma haqida umumiy ma'lumot. Ular xizmatni ishlatib turish va suiiste'molga (soxta yoki ommaviy bronlarga) qarshi cheklovlar uchun kerak.",
          ],
        },
        {
          type: "p",
          text: "Katalogdagi ayrim restoranlarni faqat telefon orqali band qilish mumkin. Ularda «Raqamni ko'rsatish», «Nusxalash» yoki «Qo'ng'iroq qilish»ni bosganingizda biz bosishlarni anonim sanaymiz: ism, telefon raqami va IP-manzilsiz. Bu ma'lumotdan aniq bir odamni bilib bo'lmaydi.",
        },
        {
          type: "p",
          text: "Shuningdek, saytga necha kishi kirgani, qaysi sahifalarni ochgani va qayerdan kelganini (masalan, Instagram'dan) sanaymiz. Hisobda ism, telefon raqami va IP-manzil yo'q, tashrif belgisi esa har kuni o'zgaradi. Bronga faqat manba nomini qo'shamiz.",
        },
        {
          type: "p",
          text: "Biz bank kartasi ma'lumotlarini, parollarni yoki pasport ma'lumotlarini so'ramaymiz.",
        },
      ],
    },
    {
      id: "purposes",
      heading: "Ma'lumotlardan nima uchun foydalanamiz",
      blocks: [
        {
          type: "ul",
          items: [
            "bronni yaratish, tasdiqlash va boshqarish (jumladan, bekor qilish);",
            "bron holati haqida Telegram orqali xabar yuborish: bron qabul qilindi, tasdiqlandi yoki rad etildi (muqobil vaqt bilan), tashrifdan oldin eslatma va tashrifdan keyin minnatdorchilik xabari;",
            "ma'lumotlaringiz bron qilgan restoranga yetkazilishi, shunda u sizni kutib olishga tayyorlanadi;",
            "soxta va ommaviy bronlardan himoyalanish, xizmat xavfsizligi;",
            "xizmatni yaxshilash va qonun talablarini bajarish.",
          ],
        },
        {
          type: "p",
          text: "Ma'lumotlarni qayta ishlash asosi: sizning roziligingiz (Telegram'da kontaktingizni ulashganingizda berasiz) va siz so'ragan bronni bajarish zarurati. Rozilikni istalgan vaqtda qaytarib olishingiz mumkin (\"Sizning huquqlaringiz\" bo'limiga qarang).",
        },
      ],
    },
    {
      id: "telegram",
      heading: "Telegram'dan foydalanish",
      blocks: [
        {
          type: "p",
          text: "Bron Telegram'dagi botimizda tasdiqlanadi. Bot orqali telefon raqamingizni faqat siz o'zingiz \"kontaktni yuborish\" tugmasi bilan ulashasiz. Bildirishnomalar ham Telegram orqali keladi. Telegram alohida xizmat bo'lib, u o'z maxfiylik siyosatiga muvofiq ishlaydi va biz uning ma'lumotlar bilan ishlashini nazorat qilmaymiz.",
        },
      ],
    },
    {
      id: "sharing",
      heading: "Ma'lumotlarni kimlarga beramiz",
      blocks: [
        {
          type: "ul",
          items: [
            "Siz bron qilgan restoran: ism, telefon, bron tafsilotlari va izohlar. Restoran xodimlari bronni bajarish uchun ularni ko'radi. Restoran ma'lumotlarni o'z mijozlar bazasida saqlashi mumkin, bunga restoranning o'zi javobgar;",
            "xizmat ko'rsatuvchilar: Vercel (veb-hosting), Evropada joylashgan Postgres ma'lumotlar bazasi xizmati, Telegram. Ular ma'lumotlarni faqat xizmatni ta'minlash uchun qayta ishlaydi;",
            "davlat organlari — faqat qonun talab qilgan hollarda.",
          ],
        },
        {
          type: "p",
          text: "Ma'lumotlaringizni uchinchi tomonlarga sotmaymiz va reklama maqsadida bermaymiz.",
        },
      ],
    },
    {
      id: "storage",
      heading: "Ma'lumotlar qayerda saqlanadi",
      blocks: [
        {
          type: "p",
          text: "Ma'lumotlar bulutli provayderlarda saqlanadi: ma'lumotlar bazasi Evropadagi Postgres hostingida, veb-sayt esa Vercel'da ishlaydi. Demak, ma'lumotlar O'zbekiston hududidan tashqarida qayta ishlanishi mumkin.",
        },
        {
          type: "p",
          text: "O'zbekiston Respublikasining \"Shaxsiy ma'lumotlar to'g'risida\"gi Qonuni (ZRU-547) talablariga rioya qilish uchun choralar ko'ramiz. Jumladan, O'zbekiston fuqarolari ma'lumotlarini lokalizatsiya qilish talablarini o'rganmoqdamiz va ma'lumotlarni O'zbekistondagi serverga ko'chirishni rejalashtirmoqdamiz. Bu o'zgarsa, ushbu siyosatni yangilaymiz.",
        },
      ],
    },
    {
      id: "retention",
      heading: "Ma'lumotlarni qancha muddat saqlaymiz",
      blocks: [
        {
          type: "ul",
          items: [
            "bronlar restoranning tashriflar tarixi va xizmat ishi uchun kerak bo'lgan muddat davomida yoki siz o'chirishni so'ragunga qadar saqlanadi;",
            "tizimga kirish seanslari va muddati o'tgan bron qoralamalari (tasdiqlanmagan so'rovlar) avtomatik tozalanadi;",
            "qonun talab qilgan hollarda ma'lumotlar uzoqroq saqlanishi mumkin.",
          ],
        },
        {
          type: "p",
          text: "Hozircha tarix uchun qat'iy muddat belgilanmagan; belgilansa, shu yerda ko'rsatamiz.",
        },
      ],
    },
    {
      id: "rights",
      heading: "Sizning huquqlaringiz",
      blocks: [
        {
          type: "p",
          text: `Siz quyidagilarni so'rashingiz mumkin: o'zingiz haqingizda qanday ma'lumotlar borligini bilish, noto'g'ri ma'lumotni tuzatish, ma'lumotlarni o'chirish, rozilikni qaytarib olish yoki qayta ishlashga e'tiroz bildirish. Buning uchun ${E.email} manziliga yozing. Shaxsingizni tasdiqlashingiz so'ralishi mumkin. So'rovga maqbul muddatda javob beramiz.`,
        },
        {
          type: "p",
          text: "O'chirish so'rovida sizning shaxsiy ma'lumotlaringiz o'chiriladi yoki shaxsiylashtirilmaydi. Restoranga allaqachon yetkazilgan ma'lumotlar uchun restoranning o'ziga murojaat qilishingiz kerak bo'lishi mumkin. Huquqlaringiz buzilgan deb hisoblasangiz, vakolatli davlat organiga ham shikoyat qilishingiz mumkin.",
        },
      ],
    },
    {
      id: "cookies",
      heading: "Cookie fayllar",
      blocks: [
        {
          type: "p",
          text: "Hozir faqat xizmat ishlashi uchun zarur cookie'lardan foydalanamiz: tizimga kirganingizdan keyingi seans cookie'si va Telegram orqali kirish jarayonida beriladigan qisqa muddatli cookie'lar. Reklama yoki kuzatuvchi cookie'lar yo'q.",
        },
        {
          type: "p",
          text: "Kelajakda foydalanish statistikasi uchun analitika qo'shishimiz mumkin. Shunday bo'lsa, bu siyosatni yangilaymiz va kerak bo'lsa rozilik so'raymiz.",
        },
      ],
    },
    {
      id: "security",
      heading: "Xavfsizlik",
      blocks: [
        {
          type: "p",
          text: "Ma'lumotlar HTTPS orqali uzatiladi, ularga kirish cheklangan, shaxsiy ma'lumotlar jurnallarga va havolalarga yozilmaydi. Biroq internet orqali uzatishning mutlaq xavfsizligini kafolatlab bo'lmaydi.",
        },
      ],
    },
    {
      id: "changes",
      heading: "Siyosatdagi o'zgarishlar",
      blocks: [
        {
          type: "p",
          text: "Xizmat o'zgarganda yoki qonun talab qilganda ushbu siyosatni yangilashimiz mumkin. Yangi tahrir shu sahifada e'lon qilinadi, yuqorida oxirgi yangilanish sanasi ko'rsatiladi.",
        },
      ],
    },
    {
      id: "contact",
      heading: "Aloqa",
      blocks: [
        {
          type: "p",
          text: `${E.name}, ${E.address}. Elektron pochta: ${E.email}.`,
        },
      ],
    },
  ],
};
