import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DeleteButton } from "@/components/delete-button";
import { LinkButton } from "@/components/link-button";
import { getMarketPrices } from "@/db/queries/prices";
import { getHolding } from "@/db/queries/wealth";
import { isId } from "@/lib/wealth/input";
import { CATEGORY_LABELS } from "@/lib/wealth/options";
import { editHolding, removeHolding } from "../actions";
import { EditHoldingForm } from "./edit-holding-form";

export const metadata: Metadata = { title: "Edit holding | Aurum" };

export default async function HoldingPage({
  params,
  searchParams,
}: PageProps<"/holdings/[id]">) {
  const { id } = await params;
  const { from } = await searchParams;
  const holding = isId(id) ? await getHolding(id) : null;
  if (!holding) notFound();
  const priceSources =
    holding.tracking === "units" ? [...(await getMarketPrices()).keys()] : [];

  return (
    <>
      <div>
        <h1 className="text-xl font-semibold break-words">{holding.name}</h1>
        <p className="text-muted-foreground">
          {CATEGORY_LABELS[holding.category]}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {!holding.lunoAsset && (
          <LinkButton href={`/journal/new?holding=${holding.id}`}>
            Add entry
          </LinkButton>
        )}
        {!holding.priceSource && (
          <LinkButton href="/holdings/values" variant="outline">
            Update value
          </LinkButton>
        )}
      </div>
      <EditHoldingForm
        action={editHolding.bind(null, holding.id, from === "zakat")}
        holding={{
          name: holding.name,
          category: holding.category,
          zakatRule: holding.zakatRule,
          zakatAmount: holding.zakatAmount,
          priceSource: holding.priceSource,
        }}
        priceSources={priceSources}
      />
      <DeleteButton
        action={removeHolding.bind(null, holding.id)}
        label="Delete holding"
        title={`Delete ${holding.name}?`}
        text="Its saved prices are deleted too. This cannot be undone. Your real holding is not affected."
      />
    </>
  );
}
