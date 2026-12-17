CREATE TABLE "luno_connections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"encrypted_key" text NOT NULL,
	"syncing_since" timestamp with time zone,
	"attempted_at" timestamp with time zone,
	"synced_at" timestamp with time zone,
	"problem" text,
	"needs_rebuild" boolean DEFAULT true NOT NULL,
	"to_check" integer DEFAULT 0 NOT NULL,
	"balances" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "luno_connections_user_id_unique" UNIQUE("user_id"),
	CONSTRAINT "luno_connections_id_user_unique" UNIQUE("id","user_id")
);
--> statement-breakpoint
CREATE TABLE "luno_rows" (
	"connection_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"luno_account_id" text NOT NULL,
	"row_index" integer NOT NULL,
	"currency" text NOT NULL,
	"at" timestamp with time zone NOT NULL,
	"kind" text NOT NULL,
	"delta" numeric(38, 18) NOT NULL,
	"reference" text NOT NULL,
	"description" text NOT NULL,
	CONSTRAINT "luno_rows_connection_id_luno_account_id_row_index_pk" PRIMARY KEY("connection_id","luno_account_id","row_index")
);
--> statement-breakpoint
CREATE TABLE "luno_values" (
	"connection_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"reference" text NOT NULL,
	"value" numeric(18, 2) NOT NULL,
	CONSTRAINT "luno_values_connection_id_reference_pk" PRIMARY KEY("connection_id","reference")
);
--> statement-breakpoint
ALTER TABLE "transactions" DROP CONSTRAINT "transactions_amounts_check";--> statement-breakpoint
ALTER TABLE "transactions" ALTER COLUMN "amount" SET DATA TYPE numeric(28, 10);--> statement-breakpoint
ALTER TABLE "transactions" ALTER COLUMN "fee" SET DATA TYPE numeric(28, 10);--> statement-breakpoint
ALTER TABLE "transactions" ALTER COLUMN "fee" SET DEFAULT '0';--> statement-breakpoint
ALTER TABLE "holdings" ADD COLUMN "luno_asset" text;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "source" text;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "source_ref" text;--> statement-breakpoint
ALTER TABLE "luno_connections" ADD CONSTRAINT "luno_connections_account_fk" FOREIGN KEY ("account_id","user_id") REFERENCES "public"."wealth_accounts"("id","user_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "luno_rows" ADD CONSTRAINT "luno_rows_connection_fk" FOREIGN KEY ("connection_id","user_id") REFERENCES "public"."luno_connections"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "luno_values" ADD CONSTRAINT "luno_values_connection_fk" FOREIGN KEY ("connection_id","user_id") REFERENCES "public"."luno_connections"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "holdings" ADD CONSTRAINT "holdings_account_asset_unique" UNIQUE("account_id","luno_asset");--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_account_source_unique" UNIQUE("account_id","source_ref");--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_amounts_check" CHECK (("transactions"."amount" > 0 or ("transactions"."amount" = 0 and "transactions"."source" is not null)) and "transactions"."fee" >= 0 and ("transactions"."quantity" is null or "transactions"."quantity" > 0));