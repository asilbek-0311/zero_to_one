import type { PerkValue } from "@/db/schema";
import type { PlatformBranch } from "@/lib/platform/queries";
import type { updateBranchSchema } from "@/lib/platform/schemas";
import type { z } from "zod";

/**
 * The branch form keeps every field as text (inputs are strings) and turns
 * it into the action input on submit. Pure, so it is unit-tested.
 */

export interface PerkDraft {
  uz: string;
  ru: string;
  en: string;
}

export interface BranchDraft {
  name: string;
  slug: string;
  city: string;
  district: string;
  addressUz: string;
  addressRu: string;
  addressEn: string;
  lat: string;
  lng: string;
  phone: string;
  instagram: string;
  telegram: string;
  staffChatId: string;
  cuisines: string[];
  features: string[];
  occasions: string[];
  priceLevel: string;
  avgBillUzs: string;
  coverUrl: string;
  menuUrl: string;
  photos: string;
  aboutUz: string;
  aboutRu: string;
  aboutEn: string;
  dressCode: string;
  perks: Record<string, PerkDraft>;
}

/** Legacy perks were one "Uzbek / Russian" string. */
export function perkToDraft(perk: PerkValue | undefined): PerkDraft {
  if (!perk) return { uz: "", ru: "", en: "" };
  if (typeof perk === "string") {
    const parts = perk.split(" / ").map((p) => p.trim());
    return parts.length === 2 ? { uz: parts[0], ru: parts[1], en: "" } : { uz: perk.trim(), ru: "", en: "" };
  }
  return { uz: perk.uz ?? "", ru: perk.ru ?? "", en: perk.en ?? "" };
}

const str = (v: string | number | null | undefined) => (v === null || v === undefined ? "" : String(v));

export function branchToDraft(b: PlatformBranch): BranchDraft {
  return {
    name: b.name,
    slug: b.slug,
    city: b.city,
    district: str(b.district),
    addressUz: str(b.addressUz),
    addressRu: str(b.addressRu),
    addressEn: str(b.addressEn),
    lat: str(b.lat),
    lng: str(b.lng),
    phone: str(b.phone),
    instagram: str(b.instagram),
    telegram: str(b.telegram),
    staffChatId: str(b.staffChatId),
    cuisines: b.cuisines,
    features: b.features,
    occasions: b.occasions,
    priceLevel: str(b.priceLevel),
    avgBillUzs: str(b.avgBillUzs),
    coverUrl: str(b.coverUrl),
    menuUrl: str(b.menuUrl),
    photos: b.photos.join("\n"),
    aboutUz: str(b.aboutUz),
    aboutRu: str(b.aboutRu),
    aboutEn: str(b.aboutEn),
    dressCode: str(b.dressCode),
    perks: Object.fromEntries(Object.entries(b.perks).map(([k, v]) => [k, perkToDraft(v)])),
  };
}

/** "" -> null, otherwise a number (NaN stays NaN so validation rejects it). */
function num(value: string): number | null {
  const trimmed = value.trim().replace(/\s/g, "").replace(",", ".");
  return trimmed === "" ? null : Number(trimmed);
}

export function draftToInput(branchId: string, d: BranchDraft): z.input<typeof updateBranchSchema> {
  return {
    branchId,
    name: d.name,
    slug: d.slug,
    city: d.city,
    district: d.district,
    addressUz: d.addressUz,
    addressRu: d.addressRu,
    addressEn: d.addressEn,
    lat: num(d.lat),
    lng: num(d.lng),
    phone: d.phone,
    instagram: d.instagram,
    telegram: d.telegram,
    staffChatId: num(d.staffChatId),
    cuisines: d.cuisines,
    features: d.features,
    occasions: d.occasions,
    priceLevel: num(d.priceLevel),
    avgBillUzs: num(d.avgBillUzs),
    coverUrl: d.coverUrl,
    menuUrl: d.menuUrl,
    photos: d.photos
      .split("\n")
      .map((p) => p.trim())
      .filter(Boolean),
    aboutUz: d.aboutUz,
    aboutRu: d.aboutRu,
    aboutEn: d.aboutEn,
    dressCode: d.dressCode,
    // Perks belong to the occasions the branch offers; perks of unticked occasions are dropped.
    perks: Object.fromEntries(d.occasions.filter((o) => d.perks[o]).map((o) => [o, d.perks[o]])),
  } as z.input<typeof updateBranchSchema>;
}
