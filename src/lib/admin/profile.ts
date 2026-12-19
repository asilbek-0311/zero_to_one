import type { z } from "zod";
import type { PerkValue } from "@/db/schema";
import { num, perkToDraft, str, type PerkDraft } from "@/lib/platform/branch-draft";
import { updateBranchSchema } from "@/lib/platform/schemas";

/**
 * The guest-facing profile an owner or manager may edit from /admin
 * settings. Same rules as the platform branch editor (one zod schema),
 * minus what stays with the platform: slug, city, coordinates and the
 * staff chat. Client-safe and pure, so it is unit-tested.
 */

export const branchProfileSchema = updateBranchSchema.pick({
  branchId: true,
  name: true,
  district: true,
  addressUz: true,
  addressRu: true,
  addressEn: true,
  phone: true,
  instagram: true,
  telegram: true,
  cuisines: true,
  features: true,
  occasions: true,
  priceLevel: true,
  avgBillUzs: true,
  dressCode: true,
  aboutUz: true,
  aboutRu: true,
  aboutEn: true,
  perks: true,
});

export type BranchProfileInput = z.input<typeof branchProfileSchema>;

export interface BranchProfile {
  name: string;
  district: string | null;
  addressUz: string | null;
  addressRu: string | null;
  addressEn: string | null;
  phone: string | null;
  instagram: string | null;
  telegram: string | null;
  cuisines: string[];
  features: string[];
  occasions: string[];
  priceLevel: number | null;
  avgBillUzs: number | null;
  dressCode: string | null;
  aboutUz: string | null;
  aboutRu: string | null;
  aboutEn: string | null;
  perks: Record<string, PerkValue>;
}

export const PROFILE_TEXT_FIELDS = [
  "name",
  "district",
  "addressUz",
  "addressRu",
  "addressEn",
  "phone",
  "instagram",
  "telegram",
  "priceLevel",
  "avgBillUzs",
  "dressCode",
  "aboutUz",
  "aboutRu",
  "aboutEn",
] as const;
export type ProfileTextField = (typeof PROFILE_TEXT_FIELDS)[number];

export type ProfileDraft = Record<ProfileTextField, string> & {
  cuisines: string[];
  features: string[];
  occasions: string[];
  perks: Record<string, PerkDraft>;
};

export function profileToDraft(p: BranchProfile): ProfileDraft {
  return {
    name: p.name,
    district: str(p.district),
    addressUz: str(p.addressUz),
    addressRu: str(p.addressRu),
    addressEn: str(p.addressEn),
    phone: str(p.phone),
    instagram: str(p.instagram),
    telegram: str(p.telegram),
    priceLevel: str(p.priceLevel),
    avgBillUzs: str(p.avgBillUzs),
    dressCode: str(p.dressCode),
    aboutUz: str(p.aboutUz),
    aboutRu: str(p.aboutRu),
    aboutEn: str(p.aboutEn),
    cuisines: p.cuisines,
    features: p.features,
    occasions: p.occasions,
    perks: Object.fromEntries(Object.entries(p.perks).map(([k, v]) => [k, perkToDraft(v)])),
  };
}

export function profileDraftToInput(branchId: string, d: ProfileDraft): BranchProfileInput {
  return {
    branchId,
    name: d.name,
    district: d.district,
    addressUz: d.addressUz,
    addressRu: d.addressRu,
    addressEn: d.addressEn,
    phone: d.phone,
    instagram: d.instagram,
    telegram: d.telegram,
    cuisines: d.cuisines,
    features: d.features,
    occasions: d.occasions,
    priceLevel: num(d.priceLevel),
    avgBillUzs: num(d.avgBillUzs),
    dressCode: d.dressCode,
    aboutUz: d.aboutUz,
    aboutRu: d.aboutRu,
    aboutEn: d.aboutEn,
    // Perks of unticked occasions are dropped.
    perks: Object.fromEntries(d.occasions.filter((o) => d.perks[o]).map((o) => [o, d.perks[o]])),
  } as BranchProfileInput;
}
