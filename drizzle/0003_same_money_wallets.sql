ALTER TABLE "recurring" ADD COLUMN "also_wallet_ids" uuid[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "transaction" ADD COLUMN "also_wallet_ids" uuid[] DEFAULT '{}' NOT NULL;