ALTER TYPE "public"."nisab_source" ADD VALUE 'auto';--> statement-breakpoint
CREATE TABLE "market_prices" (
	"source" text NOT NULL,
	"date" date NOT NULL,
	"price" numeric(28, 10) NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "market_prices_source_date_pk" PRIMARY KEY("source","date"),
	CONSTRAINT "market_prices_price_check" CHECK ("market_prices"."price" > 0)
);
--> statement-breakpoint
ALTER TABLE "holdings" ADD COLUMN "price_source" text;--> statement-breakpoint
ALTER TABLE "holdings" ADD CONSTRAINT "holdings_price_source_check" CHECK ("holdings"."price_source" is null or "holdings"."tracking" = 'units');