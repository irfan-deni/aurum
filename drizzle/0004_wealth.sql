CREATE TYPE "public"."holding_category" AS ENUM('gold', 'jewellery', 'shares', 'fund', 'crypto', 'asnb', 'other');--> statement-breakpoint
CREATE TYPE "public"."holding_tracking" AS ENUM('units', 'value');--> statement-breakpoint
CREATE TYPE "public"."nisab_source" AS ENUM('gold', 'official');--> statement-breakpoint
CREATE TYPE "public"."platform" AS ENUM('luno', 'wahed', 'moomoo', 'gold', 'asnb', 'bank', 'other');--> statement-breakpoint
CREATE TYPE "public"."transaction_type" AS ENUM('buy', 'sell', 'deposit', 'withdrawal', 'income');--> statement-breakpoint
CREATE TYPE "public"."zakat_rule" AS ENUM('full', 'amount', 'none', 'undecided');--> statement-breakpoint
CREATE TABLE "holdings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"name" text NOT NULL,
	"category" "holding_category" NOT NULL,
	"tracking" "holding_tracking" NOT NULL,
	"unit_label" text,
	"zakat_rule" "zakat_rule" NOT NULL,
	"zakat_amount" numeric(18, 2),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "holdings_id_user_unique" UNIQUE("id","user_id"),
	CONSTRAINT "holdings_id_account_unique" UNIQUE("id","account_id"),
	CONSTRAINT "holdings_zakat_amount_check" CHECK (("holdings"."zakat_rule" = 'amount') = ("holdings"."zakat_amount" is not null))
);
--> statement-breakpoint
CREATE TABLE "transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"holding_id" uuid,
	"type" "transaction_type" NOT NULL,
	"date" date NOT NULL,
	"quantity" numeric(28, 10),
	"amount" numeric(18, 2) NOT NULL,
	"fee" numeric(18, 2) DEFAULT '0' NOT NULL,
	"external" boolean DEFAULT false NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "transactions_holding_check" CHECK (case when "transactions"."type" in ('buy', 'sell') then "transactions"."holding_id" is not null when "transactions"."type" in ('deposit', 'withdrawal') then "transactions"."holding_id" is null else true end),
	CONSTRAINT "transactions_amounts_check" CHECK ("transactions"."amount" > 0 and "transactions"."fee" >= 0 and ("transactions"."quantity" is null or "transactions"."quantity" > 0))
);
--> statement-breakpoint
CREATE TABLE "valuations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"holding_id" uuid NOT NULL,
	"date" date NOT NULL,
	"value" numeric(28, 10) NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "valuations_holding_date_unique" UNIQUE("holding_id","date"),
	CONSTRAINT "valuations_value_check" CHECK ("valuations"."value" >= 0)
);
--> statement-breakpoint
CREATE TABLE "wealth_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"platform" "platform" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wealth_accounts_id_user_unique" UNIQUE("id","user_id")
);
--> statement-breakpoint
CREATE TABLE "zakat_settings" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"nisab_source" "nisab_source" NOT NULL,
	"nisab_value" numeric(18, 2) NOT NULL,
	"nisab_date" date NOT NULL,
	"year_start" date
);
--> statement-breakpoint
ALTER TABLE "holdings" ADD CONSTRAINT "holdings_account_fk" FOREIGN KEY ("account_id","user_id") REFERENCES "public"."wealth_accounts"("id","user_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_account_fk" FOREIGN KEY ("account_id","user_id") REFERENCES "public"."wealth_accounts"("id","user_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_holding_fk" FOREIGN KEY ("holding_id","account_id") REFERENCES "public"."holdings"("id","account_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "valuations" ADD CONSTRAINT "valuations_holding_fk" FOREIGN KEY ("holding_id","user_id") REFERENCES "public"."holdings"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "holdings_user_idx" ON "holdings" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "transactions_user_date_idx" ON "transactions" USING btree ("user_id","date" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "wealth_accounts_user_idx" ON "wealth_accounts" USING btree ("user_id");