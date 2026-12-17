ALTER TABLE "trading_accounts" DROP CONSTRAINT "trading_accounts_server_login_unique";--> statement-breakpoint
ALTER TABLE "trading_accounts" ADD COLUMN "user_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "trading_accounts" ADD CONSTRAINT "trading_accounts_user_server_login_unique" UNIQUE("user_id","server","login");