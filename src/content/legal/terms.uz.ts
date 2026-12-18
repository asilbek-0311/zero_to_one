import { LEGAL_ENTITY as E } from "./entity";
import type { LegalDoc } from "./types";

// TODO(owner): fill in the legal entity placeholders in ./entity.ts and have the
// text reviewed by a lawyer before launch (docs/SPEC.md section 13). The
// governing-law section in particular needs legal confirmation.

export const termsUz: LegalDoc = {
  title: "Foydalanish shartlari",
  description:
    "Joyband stol band qilish xizmatidan foydalanish shartlari: bronlar, bekor qilish, restoranlar va xizmat javobgarligi.",
  updatedLabel: "Oxirgi yangilanish",
  tocLabel: "Mundarija",
  related: { label: "Maxfiylik siyosati" },
  intro: [
    "Joyband saytidan va Telegram'dagi botidan foydalanib, siz ushbu shartlarga rozilik bildirasiz. Agar rozi bo'lmasangiz, xizmatdan foydalanmang.",
  ],
  sections: [
    {
      id: "service",
      heading: "Xizmat nima",
      blocks: [
        {
          type: "p",
          text: `Joyband — mehmonlar va restoranlar o'rtasidagi vositachi: biz bo'sh vaqtlarni ko'rsatamiz va bron so'rovingizni restoranga yetkazamiz. Xizmatni ${E.name} (${E.address}) taqdim etadi. Restoranda ovqatlanish shartnomasi sizning va restoran o'rtasida tuziladi, Joyband uning tarafi emas.`,
        },
      ],
    },
    {
      id: "pilot",
      heading: "Sinov (pilot) bosqichi",
      blocks: [
        {
          type: "p",
          text: "Xizmat hozir Toshkentda sinov rejimida ishlaydi. Imkoniyatlar, restoranlar ro'yxati va qoidalar o'zgarishi mumkin, uzilishlar va xatolar bo'lishi mumkin. Biz xizmat doimiy va xatosiz ishlashini kafolatlamaymiz.",
        },
      ],
    },
    {
      id: "booking",
      heading: "Bron qanday ishlaydi",
      blocks: [
        {
          type: "ul",
          items: [
            "restoranlarni ko'rish uchun ro'yxatdan o'tish shart emas;",
            "bron qilish uchun Telegram'dagi botda bronni tasdiqlaysiz va telefon raqamingizni \"kontaktni yuborish\" tugmasi bilan ulashasiz;",
            "tanlangan stol sizning so'rovingiz uchun qisqa vaqt (taxminan 15 daqiqa) band qilib turiladi; shu vaqt ichida Telegram'da tasdiqlamasangiz, so'rov bekor bo'ladi;",
            "bron so'rovi restoranga yuboriladi. Restoran so'rovni darhol tasdiqlashi yoki rad etishi (muqobil vaqt taklif qilgan holda) mumkin. Bron holatini Telegram'dagi xabarlardan bilib olasiz;",
            "bron restoran uni tasdiqlaganidan keyingina kuchga kiradi (agar restoran avtomatik tasdiqlashni yoqmagan bo'lsa).",
          ],
        },
        {
          type: "p",
          text: "Bitta mehmon bir filialda bir vaqtning o'zida cheklangan sondagi faol bronga ega bo'lishi mumkin.",
        },
      ],
    },
    {
      id: "restaurant",
      heading: "Restoran javobgarligi",
      blocks: [
        {
          type: "p",
          text: "Restoran o'z xizmati uchun javobgar: ovqat sifati va xavfsizligi, narxlar, stol bilan ta'minlash, kutish vaqti, allergenlar haqida ma'lumot, o'z ichki qoidalari. Joyband bu masalalar uchun javobgar emas. Restoran bilan nizolarni avvalo restoranning o'zi bilan hal qiling.",
        },
        {
          type: "p",
          text: "Agar restoran kafolat puli yoki to'lov joriy qilsa, bu bronni tasdiqlashdan oldin ko'rsatiladi.",
        },
      ],
    },
    {
      id: "cancellation",
      heading: "Bekor qilish, o'zgartirish va kelmaslik",
      blocks: [
        {
          type: "ul",
          items: [
            "bronni Telegram'dagi eslatma xabaridagi \"Bekor qilish\" tugmasi yoki \"Bronlarim\" bo'limi orqali bekor qilishingiz mumkin;",
            "bekor qilish uchun oxirgi muddat (cutoff) har bir filialda alohida belgilanadi va bron paytida ko'rsatiladi. Shu muddatdan keyin bronni o'zingiz bekor qila olmaysiz, restoranga bevosita murojaat qiling;",
            "kelmaslik (no-show) va kechikish qoidalarini restoran belgilaydi. Kelmagan bronlar tarixda belgilanadi va restoran keyingi bronlarni qabul qilishda buni hisobga olishi mumkin;",
            "agar kechikayotgan bo'lsangiz, imkon qadar restoranni ogohlantiring: stolni qancha kutishni restoranning o'zi belgilaydi.",
          ],
        },
      ],
    },
    {
      id: "conduct",
      heading: "Foydalanuvchi majburiyatlari va suiiste'mol",
      blocks: [
        {
          type: "ul",
          items: [
            "to'g'ri ism va o'zingizga tegishli telefon raqamini ko'rsating;",
            "soxta, ommaviy yoki o'ynoqi bronlar qilmang, boshqa odam nomidan ruxsatsiz bron qilmang;",
            "avtomatlashtirilgan vositalar (botlar, skriptlar) bilan xizmatga yuklama bermang, himoya choralarini aylanib o'tishga urinmang;",
            "boshqa foydalanuvchilar, restoranlar va xizmat xodimlariga hurmat bilan munosabatda bo'ling.",
          ],
        },
        {
          type: "p",
          text: "Qoidalar buzilsa yoki suiiste'mol aniqlansa, biz bronlarni bekor qilish, yangi bronlarni cheklash yoki hisobingizni bloklash huquqiga egamiz.",
        },
      ],
    },
    {
      id: "liability",
      heading: "Javobgarlikning chegarasi",
      blocks: [
        {
          type: "p",
          text: "Xizmat \"mavjud holda\" taqdim etiladi. Qonun ruxsat bergan darajada Joyband restoran xizmatidan, bronning rad etilishi yoki o'zgartirilishidan, texnik uzilishlardan va bilvosita zararlardan (masalan, boy berilgan imkoniyat) javobgar bo'lmaydi. Bizning umumiy javobgarligimiz qonun ruxsat bergan chegarada cheklanadi. Qonunga ko'ra cheklab bo'lmaydigan javobgarlik ushbu shartlar bilan chiqarib tashlanmaydi.",
        },
      ],
    },
    {
      id: "data",
      heading: "Shaxsiy ma'lumotlar",
      blocks: [
        {
          type: "p",
          text: "Ma'lumotlaringiz bilan qanday ishlashimiz Maxfiylik siyosatida tushuntirilgan. Xizmatdan foydalanib, siz uni o'qiganingizni tasdiqlaysiz.",
        },
      ],
    },
    {
      id: "changes",
      heading: "Shartlardagi o'zgarishlar",
      blocks: [
        {
          type: "p",
          text: "Biz ushbu shartlarni o'zgartirishimiz mumkin, ayniqsa sinov bosqichida. Yangi tahrir shu sahifada e'lon qilinadi va oxirgi yangilanish sanasi o'zgaradi. O'zgarishdan keyin xizmatdan foydalanishni davom ettirsangiz, yangi shartlarga rozi bo'lgan hisoblanasiz.",
        },
      ],
    },
    {
      id: "law",
      heading: "Qo'llaniladigan qonun",
      blocks: [
        {
          type: "p",
          text: "Ushbu shartlarga O'zbekiston Respublikasi qonunlari qo'llaniladi. Nizolar avvalo muzokaralar yo'li bilan hal etiladi, kelishuvga erishilmasa, qonunda belgilangan tartibda sudda ko'riladi.",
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
