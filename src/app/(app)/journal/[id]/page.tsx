import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DeleteButton } from "@/components/delete-button";
import { getPortfolio, getTransaction } from "@/db/queries/wealth";
import { todayInMalaysia, trimZeros } from "@/lib/format";
import { isId } from "@/lib/wealth/input";
import { editEntry, removeEntry } from "../actions";
import { EntryForm } from "../entry-form";
import { entryPlatforms } from "../entry-platforms";

export const metadata: Metadata = { title: "Edit entry | Aurum" };

export default async function EntryPage({
  params,
}: PageProps<"/journal/[id]">) {
  const { id } = await params;
  if (!isId(id)) notFound();
  const [entry, portfolio] = await Promise.all([
    getTransaction(id),
    getPortfolio(),
  ]);
  if (!entry) notFound();
  const isTrade = entry.type === "buy" || entry.type === "sell";

  return (
    <>
      <h1 className="text-xl font-semibold">Edit entry</h1>
      <EntryForm
        action={editEntry.bind(null, entry.id)}
        submitLabel="Save"
        platforms={entryPlatforms(portfolio)}
        today={todayInMalaysia()}
        initial={{
          type: entry.type,
          accountId: entry.accountId,
          holdingId: entry.holdingId ?? "",
          date: entry.date,
          quantity: entry.quantity ? trimZeros(entry.quantity) : "",
          amount: entry.amount,
          fee: Number(entry.fee) > 0 ? entry.fee : "",
          external: isTrade ? entry.external : undefined,
          notes: entry.notes ?? "",
        }}
      />
      <DeleteButton
        action={removeEntry.bind(null, entry.id)}
        label="Delete entry"
        title="Delete this entry?"
        text="Your totals will change. This cannot be undone."
      />
    </>
  );
}
