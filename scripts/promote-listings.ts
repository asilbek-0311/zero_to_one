/**
 * Promote visible Tashkent `listings` into published bookable `restaurants` +
 * `branches` (`booking_via = 'joyband'`, `autoConfirm = false`, placeholder
 * tables) so every restaurant on the website has full cards, clickable time
 * slots, a dedicated `/r/<slug>` page, and Joyband's concierge booking flow.
 *
 * Idempotent: listings that already have a linked branch (`branches.listing_id`)
 * are skipped untouched.
 *
 *   pnpm listings:promote
 *   pnpm listings:promote --dry-run
 */
import { and, asc, eq, isNotNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../src/db/schema";
import { CONCIERGE_PLACEHOLDER_TABLES, planPromotedPlace } from "../src/lib/listings/promote";

const BATCH_SIZE = 40;

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");

  const pool = new Pool({ connectionString, max: 1 });
  try {
    const db = drizzle(pool, { schema, casing: "snake_case" });

    const [visibleListings, existingBranches, existingRestaurants] = await Promise.all([
      db
        .select({
          id: schema.listings.id,
          name: schema.listings.name,
          phone: schema.listings.phone,
          district: schema.listings.district,
          address: schema.listings.address,
          lat: schema.listings.lat,
          lon: schema.listings.lon,
          cuisines: schema.listings.cuisines,
          hours: schema.listings.hours,
          openingHours: schema.listings.openingHours,
          instagram: schema.listings.instagram,
          links: schema.listings.links,
        })
        .from(schema.listings)
        .where(and(eq(schema.listings.isVisible, true), isNotNull(schema.listings.phone)))
        .orderBy(asc(schema.listings.position)),
      db.select({ slug: schema.branches.slug, listingId: schema.branches.listingId }).from(schema.branches),
      db.select({ slug: schema.restaurants.slug }).from(schema.restaurants),
    ]);

    const alreadyPromoted = new Set(existingBranches.map((b) => b.listingId).filter((id): id is string => Boolean(id)));
    const takenBranchSlugs = new Set(existingBranches.map((b) => b.slug));
    const takenRestaurantSlugs = new Set(existingRestaurants.map((r) => r.slug));

    const pending = visibleListings.filter((l) => !alreadyPromoted.has(l.id));
    console.log(
      `Found ${visibleListings.length} visible listings (${alreadyPromoted.size} already promoted, ${pending.length} to promote).`,
    );

    if (pending.length === 0) return;

    const plans = pending.map((l) => planPromotedPlace(l, takenRestaurantSlugs, takenBranchSlugs));
    if (dryRun) {
      const knownCount = plans.filter((p) => p.hoursKnown).length;
      console.log(`[dry-run] would promote ${plans.length} places (${knownCount} with known hours). Sample:`);
      for (const p of plans.slice(0, 10)) {
        console.log(`  - ${p.name} -> /r/${p.branchSlug} (${p.district}, hoursKnown=${p.hoursKnown})`);
      }
      return;
    }

    let created = 0;
    for (let i = 0; i < plans.length; i += BATCH_SIZE) {
      const batch = plans.slice(i, i + BATCH_SIZE);
      await db.transaction(async (tx) => {
        for (const p of batch) {
          const [restaurant] = await tx
            .insert(schema.restaurants)
            .values({
              name: p.name,
              slug: p.restaurantSlug,
              isDemo: false,
              status: "published",
            })
            .returning({ id: schema.restaurants.id });

          const [branch] = await tx
            .insert(schema.branches)
            .values({
              restaurantId: restaurant.id,
              name: p.name,
              slug: p.branchSlug,
              city: "tashkent",
              district: p.district,
              addressUz: p.addressUz,
              addressRu: p.addressRu,
              lat: p.lat,
              lng: p.lng,
              phone: p.phone,
              instagram: p.instagram,
              telegram: p.telegram,
              cuisines: p.cuisines,
              hours: p.hours,
              hoursKnown: p.hoursKnown,
              bookingVia: "joyband",
              listingId: p.listingId,
              bookingSettings: { autoConfirm: false },
              status: "published",
            })
            .returning({ id: schema.branches.id });

          await tx.insert(schema.diningTables).values(
            CONCIERGE_PLACEHOLDER_TABLES.map((t, idx) => ({
              branchId: branch.id,
              label: t.label,
              seatsMin: t.seatsMin,
              seatsMax: t.seatsMax,
              sort: idx + 1,
              isActive: true,
            })),
          );
          created++;
        }
      });
      console.log(`Promoted ${created}/${plans.length}...`);
    }

    console.log(`Done: promoted ${created} listings into bookable restaurants.`);
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? `${error.name}: ${error.message}` : "Unknown error");
  process.exit(1);
});
