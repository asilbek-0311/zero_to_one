ALTER TABLE "telegram_link_tokens" ADD COLUMN "branch_id" uuid;--> statement-breakpoint
ALTER TABLE "branches" ADD COLUMN "staff_chat_title" text;