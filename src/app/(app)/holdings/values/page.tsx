import type { Metadata } from "next";
import { LinkButton } from "@/components/link-button";
import { getPortfolio } from "@/db/queries/wealth";
import {
  formatDate,
  formatMoney,
  formatUnitPrice,
  todayInMalaysia,
} from "@/lib/format";
import { EmptyState } from "../../_components/empty-state";
import { ValuesForm } from "./values-form";

export const metadata: Metadata = { title: "Update values | Aurum" };

export default async function UpdateValuesPage() {
  const { accounts } = await getPortfolio();
  const platforms = accounts
    .map((account) => ({
      ...account,
      // Prices that update by themselves need no typing.
      holdings: account.holdings.filter((h) => !h.isAutomatic),
    }))
    .filter((account) => account.holdings.length > 0)
    .map((account) => ({
      id: account.id,
      name: account.name,
      holdings: account.holdings.map((h) => {
        const last = h.latestValuation;
        const format =
          h.tracking === "units"
            ? formatUnitPrice
            : (value: string) => formatMoney(value, "MYR");
        return {
          id: h.id,
          label:
            h.tracking === "units"
              ? `${h.name}, RM for 1 ${h.unitLabel ?? "unit"}`
              : `${h.name}, total in RM`,
          hint: last
            ? `Last entered: ${format(last.value)} on ${formatDate(last.date)}`
            : undefined,
        };
      }),
    }));

  if (platforms.length === 0) {
    return (
      <EmptyState
        title="Nothing to type"
        text="Automatic prices update by themselves, and cash is worked out from your journal."
      >
        <LinkButton href="/holdings">Back to holdings</LinkButton>
      </EmptyState>
    );
  }
  return (
    <>
      <div>
        <h1 className="text-xl font-semibold">Update values</h1>
        <p className="text-muted-foreground">
          Copy what each app shows now. Leave a box empty to keep its last
          value.
        </p>
      </div>
      <ValuesForm platforms={platforms} today={todayInMalaysia()} />
    </>
  );
}
