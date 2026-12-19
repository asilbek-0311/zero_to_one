ALTER TABLE "branches" ADD COLUMN "booking_via" text DEFAULT 'restaurant' NOT NULL;--> statement-breakpoint
ALTER TABLE "branches" ADD COLUMN "hours_known" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "branches" ADD COLUMN "listing_id" text;--> statement-breakpoint
ALTER TABLE "branches" ADD CONSTRAINT "branches_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "branches" ADD CONSTRAINT "branches_listing_id_unique" UNIQUE("listing_id");