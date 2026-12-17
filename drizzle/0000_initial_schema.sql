CREATE TYPE "public"."account_mode" AS ENUM('demo', 'live');--> statement-breakpoint
CREATE TABLE "trading_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"label" text NOT NULL,
	"broker" text NOT NULL,
	"server" text NOT NULL,
	"login" text NOT NULL,
	"mode" "account_mode" NOT NULL,
	"currency" varchar(3) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trading_accounts_server_login_unique" UNIQUE("server","login")
);
--> statement-breakpoint
CREATE TABLE "account_snapshots" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "account_snapshots_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"account_id" uuid NOT NULL,
	"balance" numeric(18, 2) NOT NULL,
	"equity" numeric(18, 2) NOT NULL,
	"margin" numeric(18, 2) NOT NULL,
	"free_margin" numeric(18, 2) NOT NULL,
	"captured_at" timestamp with time zone NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "account_snapshots_account_captured_unique" UNIQUE("account_id","captured_at")
);
--> statement-breakpoint
ALTER TABLE "account_snapshots" ADD CONSTRAINT "account_snapshots_account_id_trading_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."trading_accounts"("id") ON DELETE restrict ON UPDATE no action;