import { everyDay } from "./hours";
import type { SeedRestaurant, SeedTable, TableShape } from "./types";

const t = (
  label: string,
  zone: string,
  seatsMin: number,
  seatsMax: number,
  shape: TableShape,
  x: number,
  y: number,
): SeedTable => ({ label, zone, seatsMin, seatsMax, shape, x, y });

/** Fictional late-night grill with a rooftop. Auto-confirm on. Not a real business. */
export const zarafshonGrill: SeedRestaurant = {
  name: "Zarafshon Grill & Terrace",
  slug: "zarafshon-grill",
  descriptionUz: "Demo: ochiq olovda pishirilgan shashlik va tungi terrasa, kechqurun jonli musiqa.",
  descriptionRu: "Демо: шашлык на открытом огне и ночная терраса, вечером живая музыка.",
  descriptionEn: "Demo: open-fire grill and a late-night terrace with live music in the evening.",
  branches: [
    {
      name: "Zarafshon Grill Chilonzor",
      slug: "zarafshon-grill-chilonzor",
      district: "Chilonzor",
      addressUz: "Chilonzor tumani, Muqimiy ko'chasi 31 (demo manzil)",
      addressRu: "Чиланзарский район, ул. Муқимий, 31 (демо-адрес)",
      addressEn: "31 Muqimiy St, Chilonzor District (demo address)",
      lat: 41.2755,
      lng: 69.2043,
      phone: "+998 90 000 00 21",
      instagram: "zarafshon.grill.demo",
      cuisines: ["grill", "uzbek", "caucasian"],
      features: ["terrace", "rooftop", "live-music", "hookah", "open-late"],
      occasions: ["date-night", "friends", "birthday", "anniversary"],
      priceLevel: 3,
      avgBillUzs: 260_000,
      // Closes at 02:00: the interval runs past midnight.
      hours: everyDay({ open: "12:00", close: "02:00" }),
      perks: {
        anniversary: { uz: "Shirinlik va shamcha", ru: "Десерт со свечой", en: "Dessert with a candle" },
        birthday: { uz: "Tug'ilgan kun uchun salom", ru: "Поздравление от шефа", en: "Chef's birthday greeting" },
      },
      bookingSettings: {
        autoConfirm: true,
        slotMinutes: 30,
        minNoticeMinutes: 30,
        lastBookingBeforeCloseMinutes: 90,
        maxPartyOnline: 12,
        bufferMinutes: 15,
      },
      aboutUz: "Demo ta'rif. Tomorqa terrasa, jonli musiqa va kech soatgacha ochiq.",
      aboutRu: "Демо-описание. Терраса на крыше, живая музыка, работаем до двух ночи.",
      aboutEn: "Demo description. A rooftop terrace with live music, open until 2 a.m.",
      dressCode: "Smart casual",
      rating: "4.7",
      zones: ["Main hall", "Rooftop", "VIP"],
      tables: [
        t("1", "Main hall", 2, 4, "rect", 120, 140),
        t("2", "Main hall", 2, 4, "rect", 300, 140),
        t("3", "Main hall", 2, 4, "rect", 480, 140),
        t("4", "Main hall", 4, 6, "round", 160, 360),
        t("5", "Main hall", 4, 6, "round", 380, 360),
        t("6", "Main hall", 1, 2, "round", 560, 360),
        t("7", "Main hall", 6, 10, "rect", 260, 600),
        t("T1", "Rooftop", 2, 2, "round", 720, 120),
        t("T2", "Rooftop", 2, 2, "round", 720, 260),
        t("T3", "Rooftop", 2, 4, "round", 720, 400),
        t("T4", "Rooftop", 4, 6, "rect", 720, 560),
        t("V1", "VIP", 8, 14, "rect", 900, 300),
      ],
    },
  ],
};
