import { eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "@/db/schema";
import type { SeedRestaurant } from "./types";

export type SeedDb = NodePgDatabase<typeof schema>;

export interface SeededBranch {
  id: string;
  restaurantId: string;
  name: string;
  autoConfirm: boolean;
}

export interface StructureCounts {
  deletedRestaurants: number;
  restaurants: number;
  branches: number;
  zones: number;
  tables: number;
}

/**
 * Replace all demo restaurants. Runs in one transaction, so a failure leaves
 * the previous demo data untouched. Dependents (branches, zones, tables,
 * bookings, guests, memberships, events) are removed by FK cascades; only
 * rows with `is_demo = true` are ever deleted.
 */
export async function replaceDemoStructure(
  db: SeedDb,
  restaurants: readonly SeedRestaurant[],
): Promise<{ branches: SeededBranch[]; counts: StructureCounts }> {
  return db.transaction(async (tx) => {
    const deleted = await tx
      .delete(schema.restaurants)
      .where(eq(schema.restaurants.isDemo, true))
      .returning({ id: schema.restaurants.id });

    const counts: StructureCounts = {
      deletedRestaurants: deleted.length,
      restaurants: 0,
      branches: 0,
      zones: 0,
      tables: 0,
    };
    const seeded: SeededBranch[] = [];

    for (const restaurant of restaurants) {
      const [row] = await tx
        .insert(schema.restaurants)
        .values({
          name: restaurant.name,
          slug: restaurant.slug,
          descriptionUz: restaurant.descriptionUz,
          descriptionRu: restaurant.descriptionRu,
          descriptionEn: restaurant.descriptionEn,
          status: "published",
          isDemo: true,
        })
        .returning({ id: schema.restaurants.id });
      counts.restaurants += 1;

      for (const branch of restaurant.branches) {
        const [branchRow] = await tx
          .insert(schema.branches)
          .values({
            restaurantId: row.id,
            name: branch.name,
            slug: branch.slug,
            city: "Tashkent",
            district: branch.district,
            addressUz: branch.addressUz,
            addressRu: branch.addressRu,
            addressEn: branch.addressEn,
            lat: branch.lat,
            lng: branch.lng,
            phone: branch.phone,
            instagram: branch.instagram,
            cuisines: branch.cuisines,
            features: branch.features,
            occasions: branch.occasions,
            priceLevel: branch.priceLevel,
            avgBillUzs: branch.avgBillUzs,
            hours: branch.hours,
            perks: branch.perks,
            bookingSettings: branch.bookingSettings,
            aboutUz: branch.aboutUz,
            aboutRu: branch.aboutRu,
            aboutEn: branch.aboutEn,
            dressCode: branch.dressCode,
            rating: branch.rating,
            status: "published",
          })
          .returning({ id: schema.branches.id });
        counts.branches += 1;

        const zoneRows = await tx
          .insert(schema.zones)
          .values(branch.zones.map((name, sort) => ({ branchId: branchRow.id, name, sort })))
          .returning({ id: schema.zones.id, name: schema.zones.name });
        counts.zones += zoneRows.length;
        const zoneIdByName = new Map(zoneRows.map((z) => [z.name, z.id]));

        await tx.insert(schema.diningTables).values(
          branch.tables.map((table) => {
            const zoneId = zoneIdByName.get(table.zone);
            if (!zoneId) throw new Error(`Unknown zone "${table.zone}" in ${branch.slug}`);
            return {
              branchId: branchRow.id,
              zoneId,
              label: table.label,
              seatsMin: table.seatsMin,
              seatsMax: table.seatsMax,
              shape: table.shape,
              x: table.x,
              y: table.y,
              w: table.shape === "round" ? 80 : 110,
              h: 80,
            };
          }),
        );
        counts.tables += branch.tables.length;

        seeded.push({
          id: branchRow.id,
          restaurantId: row.id,
          name: branch.name,
          autoConfirm: branch.bookingSettings.autoConfirm === true,
        });
      }
    }
    return { branches: seeded, counts };
  });
}
