import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { branches, restaurants } from "@/db/schema";
import type { BranchAccess } from "./access";
import type { BranchProfile } from "./profile";

export interface BranchProfileData {
  profile: BranchProfile;
  media: { coverUrl: string | null; menuUrl: string | null; photos: string[]; logoUrl: string | null };
}

/** Profile and images of the branch the caller already has access to. */
export async function loadBranchProfile(access: BranchAccess): Promise<BranchProfileData | null> {
  const [row] = await db
    .select({
      name: branches.name,
      district: branches.district,
      addressUz: branches.addressUz,
      addressRu: branches.addressRu,
      addressEn: branches.addressEn,
      phone: branches.phone,
      instagram: branches.instagram,
      telegram: branches.telegram,
      cuisines: branches.cuisines,
      features: branches.features,
      occasions: branches.occasions,
      priceLevel: branches.priceLevel,
      avgBillUzs: branches.avgBillUzs,
      dressCode: branches.dressCode,
      aboutUz: branches.aboutUz,
      aboutRu: branches.aboutRu,
      aboutEn: branches.aboutEn,
      perks: branches.perks,
      coverUrl: branches.coverUrl,
      menuUrl: branches.menuUrl,
      photos: branches.photos,
      logoUrl: restaurants.logoUrl,
    })
    .from(branches)
    .innerJoin(restaurants, eq(restaurants.id, branches.restaurantId))
    .where(eq(branches.id, access.branch.id))
    .limit(1);
  if (!row) return null;
  const { coverUrl, menuUrl, photos, logoUrl, ...profile } = row;
  return { profile, media: { coverUrl, menuUrl, photos, logoUrl } };
}
