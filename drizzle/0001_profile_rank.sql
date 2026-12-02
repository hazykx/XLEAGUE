ALTER TABLE "lol_accounts" ADD COLUMN "puuid" text;--> statement-breakpoint
ALTER TABLE "lol_accounts" ADD COLUMN "summoner_level" integer;--> statement-breakpoint
ALTER TABLE "lol_accounts" ADD COLUMN "profile_icon_id" integer;--> statement-breakpoint
ALTER TABLE "lol_accounts" ADD COLUMN "solo_tier" text;--> statement-breakpoint
ALTER TABLE "lol_accounts" ADD COLUMN "solo_rank" text;--> statement-breakpoint
ALTER TABLE "lol_accounts" ADD COLUMN "solo_lp" integer;--> statement-breakpoint
ALTER TABLE "lol_accounts" ADD COLUMN "solo_wins" integer;--> statement-breakpoint
ALTER TABLE "lol_accounts" ADD COLUMN "solo_losses" integer;--> statement-breakpoint
ALTER TABLE "lol_accounts" ADD COLUMN "flex_tier" text;--> statement-breakpoint
ALTER TABLE "lol_accounts" ADD COLUMN "flex_rank" text;--> statement-breakpoint
ALTER TABLE "lol_accounts" ADD COLUMN "flex_lp" integer;--> statement-breakpoint
ALTER TABLE "lol_accounts" ADD COLUMN "flex_wins" integer;--> statement-breakpoint
ALTER TABLE "lol_accounts" ADD COLUMN "flex_losses" integer;--> statement-breakpoint
ALTER TABLE "lol_accounts" ADD COLUMN "riot_error" text;--> statement-breakpoint
ALTER TABLE "lol_accounts" ADD COLUMN "rank_updated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "real_name" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "nationality" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "twitch" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "kick" text;