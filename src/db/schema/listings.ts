import { boolean, date, doublePrecision, index, integer, jsonb, pgTable, text } from "drizzle-orm/pg-core";
import { timestamps } from "./columns";

/**
 * Restaurants of Tashkent from open data (data/README.md), filled by
 * `pnpm listings:import`. Guests see the rows with `isVisible` and call them;
 * places that sign up become real `restaurants` and can be booked online.
 */
export const listings = pgTable(
  "listings",
  {
    /** Stable id from data/tashkent_restaurants.json. */
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    /** Other spellings, for search. */
    aliases: text("aliases").array().notNull().default([]),
    kind: text("kind").notNull(),
    /** E.164. Shown to a guest only on request (POST /api/listings/<id>). */
    phone: text("phone"),
    otherPhones: text("other_phones").array().notNull().default([]),
    phoneReliability: text("phone_reliability", { enum: ["strong", "medium", "weak", "no_phone"] }).notNull(),
    /** Key in `Taxonomy.district`. */
    district: text("district").notNull(),
    address: text("address"),
    lat: doublePrecision("lat").notNull(),
    lon: doublePrecision("lon").notNull(),
    /** Keys in `Taxonomy.cuisine`. */
    cuisines: text("cuisines").array().notNull().default([]),
    /** What the sources call the food ("sushi", "korean"). */
    tags: text("tags").array().notNull().default([]),
    /** "09:00–23:00" when the same every day, "24/7", or null. */
    hours: text("hours"),
    /** Opening hours as the source wrote them. */
    openingHours: text("opening_hours"),
    /** Instagram user name. */
    instagram: text("instagram"),
    links: jsonb("links").$type<{ website?: string; instagram?: string; telegram?: string; facebook?: string }>().notNull().default({}),
    email: text("email"),
    details: jsonb("details").$type<Record<string, unknown>>().notNull().default({}),
    sources: text("sources").array().notNull().default([]),
    sourceIds: text("source_ids").array().notNull().default([]),
    osmUrl: text("osm_url"),
    /** When the source last changed the place. */
    sourceUpdatedOn: date("source_updated_on", { mode: "string" }),
    /** Order on the website: the most trusted and best described first. */
    position: integer("position").notNull(),
    /** Switch off to hide a place. Set once by the first import, then never overwritten. */
    isVisible: boolean("is_visible").notNull(),
    ...timestamps(),
  },
  (t) => [index("listings_visible_idx").on(t.isVisible, t.position)],
);
