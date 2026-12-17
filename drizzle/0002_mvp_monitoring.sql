CREATE TYPE "public"."trade_side" AS ENUM('buy', 'sell');--> statement-breakpoint
CREATE TABLE "ea_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_used_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "ea_tokens_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "closed_trades" (
	"account_id" uuid NOT NULL,
	"ticket" bigint NOT NULL,
	"symbol" text NOT NULL,
	"side" "trade_side" NOT NULL,
	"lots" numeric(12, 2) NOT NULL,
	"open_price" numeric(18, 6) NOT NULL,
	"opened_at" timestamp with time zone NOT NULL,
	"stop_loss" numeric(18, 6),
	"take_profit" numeric(18, 6),
	"profit" numeric(18, 2) NOT NULL,
	"swap" numeric(18, 2) NOT NULL,
	"commission" numeric(18, 2) NOT NULL,
	"close_price" numeric(18, 6) NOT NULL,
	"closed_at" timestamp with time zone NOT NULL,
	CONSTRAINT "closed_trades_account_id_ticket_pk" PRIMARY KEY("account_id","ticket")
);
--> statement-breakpoint
CREATE TABLE "open_positions" (
	"account_id" uuid NOT NULL,
	"ticket" bigint NOT NULL,
	"symbol" text NOT NULL,
	"side" "trade_side" NOT NULL,
	"lots" numeric(12, 2) NOT NULL,
	"open_price" numeric(18, 6) NOT NULL,
	"opened_at" timestamp with time zone NOT NULL,
	"stop_loss" numeric(18, 6),
	"take_profit" numeric(18, 6),
	"profit" numeric(18, 2) NOT NULL,
	"swap" numeric(18, 2) NOT NULL,
	"commission" numeric(18, 2) NOT NULL,
	"captured_at" timestamp with time zone NOT NULL,
	"current_price" numeric(18, 6) NOT NULL,
	CONSTRAINT "open_positions_account_id_captured_at_ticket_pk" PRIMARY KEY("account_id","captured_at","ticket")
);
--> statement-breakpoint
ALTER TABLE "account_snapshots" ADD COLUMN "next_reading_seconds" integer DEFAULT 1800 NOT NULL;--> statement-breakpoint
ALTER TABLE "ea_tokens" ADD CONSTRAINT "ea_tokens_account_id_trading_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."trading_accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "closed_trades" ADD CONSTRAINT "closed_trades_account_id_trading_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."trading_accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "open_positions" ADD CONSTRAINT "open_positions_account_id_trading_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."trading_accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "ea_tokens_one_active_per_account" ON "ea_tokens" USING btree ("account_id") WHERE "ea_tokens"."revoked_at" is null;--> statement-breakpoint
CREATE INDEX "closed_trades_account_closed_idx" ON "closed_trades" USING btree ("account_id","closed_at" DESC NULLS LAST);