CREATE TABLE "site_visits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"day" date NOT NULL,
	"visitor" text NOT NULL,
	"source" text,
	"pages" integer DEFAULT 1 NOT NULL,
	"opened_restaurant" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "site_visits_once_a_day" UNIQUE("day","visitor")
);
--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "came_from" text;