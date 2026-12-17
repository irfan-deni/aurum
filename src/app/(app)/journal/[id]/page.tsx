import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DeleteButton } from "@/components/delete-button";
import { getPortfolio, getTransaction } from "@/db/queries/wealth";
import {
  formatDate,
  formatMoney,
  formatQuantity,
  todayInMalaysia,
  trimZeros,
} from "@/lib/format";
import { isId } from "@/lib/wealth/input";
import { editEntry, editNotes, removeEntry } from "../actions";
import { EntryForm } from "../entry-form";
import { NotesForm } from "./notes-form";
import { entryLabel } from "@/lib/wealth/options";
import { Card, CardContent } from "@/components/ui/card";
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

  if (entry.isLocked) {
    const holding = portfolio.accounts
      .flatMap((account) => account.holdings)
      .find((h) => h.id === entry.holdingId);
    const figures = [
      ["Date", formatDate(entry.date)],
      ...(entry.quantity && holding
        ? [
            [
              "Quantity",
              `${formatQuantity(entry.quantity)} ${holding.unitLabel ?? ""}`,
            ],
          ]
        : []),
      ["Amount", formatMoney(entry.amount, "MYR")],
      ["Fee", formatMoney(entry.fee, "MYR")],
    ];
    return (
      <>
        <div>
          <h1 className="text-xl font-semibold">
            {entryLabel(entry.type, entry.amount)}
            {holding && `, ${holding.name}`}
          </h1>
          <p className="text-muted-foreground">
            Imported from Luno, so only the notes can be changed.
          </p>
        </div>
        <Card>
          <CardContent>
            <dl className="grid grid-cols-2 gap-4 text-base sm:grid-cols-4">
              {figures.map(([name, value]) => (
                <div key={name}>
                  <dt className="text-sm text-muted-foreground">{name}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
        <NotesForm
          action={editNotes.bind(null, entry.id)}
          notes={entry.notes ?? ""}
        />
      </>
    );
  }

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
          amount: trimZeros(entry.amount),
          fee: Number(entry.fee) > 0 ? trimZeros(entry.fee) : "",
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
