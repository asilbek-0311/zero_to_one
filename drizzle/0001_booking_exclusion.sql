-- Double booking prevention (SPEC 4, MVP fixes F2 and F3).
-- No two blocking bookings may hold the same table over overlapping time.
-- The range ends at blocked_until (= ends_at + buffer), so the cleaning buffer
-- is enforced by the database too. Keep the status list in sync with
-- BLOCKING_STATUSES in src/db/schema/enums.ts.
CREATE EXTENSION IF NOT EXISTS btree_gist;
--> statement-breakpoint
ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_no_table_overlap"
  EXCLUDE USING gist (
    "table_id" WITH =,
    tstzrange("starts_at", "blocked_until", '[)') WITH &&
  )
  WHERE (
    "table_id" IS NOT NULL
    AND "status" IN ('pending', 'requested', 'confirmed', 'seated', 'clearing')
  );
--> statement-breakpoint
-- Keep the timestamps honest for writes that bypass the ORM.
CREATE OR REPLACE FUNCTION joyband_touch_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER bookings_touch_updated_at BEFORE UPDATE ON "bookings"
  FOR EACH ROW EXECUTE FUNCTION joyband_touch_updated_at();
