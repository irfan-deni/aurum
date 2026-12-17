import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getPortfolio } from "@/db/queries/wealth";
import { todayInMalaysia } from "@/lib/format";
import { addEntry } from "../actions";
import { EntryForm } from "../entry-form";
import { entryPlatforms } from "../entry-platforms";

export const metadata: Metadata = { title: "Add entry | Aurum" };

export default async function NewEntryPage({
  searchParams,
}: PageProps<"/journal/new">) {
  const { holding } = await searchParams;
  const platforms = entryPlatforms(await getPortfolio());
  if (platforms.length === 0) redirect("/holdings/new-platform");

  const holdings = platforms.flatMap((p) => p.holdings);
  const chosen =
    holdings.find((h) => h.id === holding) ??
    (holdings.length === 1 ? holdings[0] : undefined);
  const today = todayInMalaysia();
  return (
    <>
      <h1 className="text-xl font-semibold">Add an entry</h1>
      <EntryForm
        action={addEntry}
        submitLabel="Add entry"
        platforms={platforms}
        today={today}
        initial={{
          type: holdings.length > 0 ? "buy" : "deposit",
          accountId: platforms.length === 1 ? platforms[0].id : "",
          holdingId: chosen?.id ?? "",
          date: today,
          quantity: "",
          amount: "",
          fee: "",
          notes: "",
        }}
      />
    </>
  );
}
