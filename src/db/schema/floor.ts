import { boolean, check, index, integer, pgTable, smallint, text, uuid } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { id, timestamps } from "./columns";
import { tableShape } from "./enums";
import { branches } from "./restaurants";

export const zones = pgTable(
  "zones",
  {
    id: id(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branches.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    sort: integer("sort").notNull().default(0),
    ...timestamps(),
  },
  (t) => [index("zones_branch_idx").on(t.branchId)],
);

/** Named `dining_tables` to avoid confusion with SQL's own "tables". */
export const diningTables = pgTable(
  "dining_tables",
  {
    id: id(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branches.id, { onDelete: "cascade" }),
    zoneId: uuid("zone_id").references(() => zones.id, { onDelete: "set null" }),
    label: text("label").notNull(),
    seatsMin: smallint("seats_min").notNull().default(1),
    seatsMax: smallint("seats_max").notNull(),
    shape: tableShape("shape").notNull().default("rect"),
    /** Floor-plan units on a 0–1000 grid. */
    x: integer("x").notNull().default(0),
    y: integer("y").notNull().default(0),
    w: integer("w").notNull().default(80),
    h: integer("h").notNull().default(80),
    isActive: boolean("is_active").notNull().default(true),
    ...timestamps(),
  },
  (t) => [
    index("dining_tables_branch_idx").on(t.branchId),
    check("dining_tables_seats_check", sql`${t.seatsMin} >= 1 AND ${t.seatsMin} <= ${t.seatsMax}`),
  ],
);
