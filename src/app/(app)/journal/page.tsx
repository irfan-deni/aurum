import type { Metadata } from "next";
import Link from "next/link";
import { LinkButton } from "@/components/link-button";
import { Card, CardContent } from "@/components/ui/card";
import { listTransactions, type JournalRow } from "@/db/queries/wealth";
import { formatDate, formatMoney, formatQuantity } from "@/lib/format";
import { isId } from "@/lib/wealth/input";
import { entryLabel } from "@/lib/wealth/options";
import { EmptyState } from "../_components/empty-state";

export const metadata: Metadata = { title: "Journal | Aurum" };

const href = (account: string | undefined, page = 1) => {
  const query = new URLSearchParams();
  if (account) query.set("platform", account);
  if (page > 1) query.set("page", String(page));
  return query.size ? `/journal?${query}` : "/journal";
};

export default async function JournalPage({
  searchParams,
}: PageProps<"/journal">) {
  const query = await searchParams;
  const account = isId(query.platform) ? query.platform : undefined;
  const asked = Number(query.page);
  const page =
    Number.isInteger(asked) && asked > 0 && asked < 100_000 ? asked : 1;
  const { rows, accounts, pageCount } = await listTransactions({
    account,
    page,
  });

  if (accounts.length === 0) {
    return (
      <EmptyState
        title="Your journal is empty"
        text="Add a platform first, then record what you buy, sell and deposit."
      >
        <LinkButton href="/holdings/new-platform">Add platform</LinkButton>
      </EmptyState>
    );
  }

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-xl font-semibold">Journal</h1>
        <LinkButton href="/journal/new">Add entry</LinkButton>
      </div>

      {accounts.length > 1 && (
        <nav aria-label="Filter by platform" className="flex flex-wrap gap-2">
          {[{ id: undefined, name: "All" }, ...accounts].map(({ id, name }) => (
            <LinkButton
              key={id ?? "all"}
              href={href(id)}
              variant={id === account ? "secondary" : "ghost"}
              aria-current={id === account ? "page" : undefined}
              className="max-w-full"
            >
              <span className="truncate">{name}</span>
            </LinkButton>
          ))}
        </nav>
      )}

      <Card>
        <CardContent>
          {rows.length === 0 ? (
            <p className="py-4 text-center text-base text-muted-foreground">
              No entries here yet.
            </p>
          ) : (
            <ul className="-my-4 divide-y">
              {rows.map((row) => (
                <Entry key={row.id} row={row} />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {pageCount > 1 && (
        <nav
          aria-label="Journal pages"
          className="flex items-center justify-between gap-4 text-sm"
        >
          {page > 1 ? (
            <LinkButton href={href(account, page - 1)} variant="outline">
              Newer
            </LinkButton>
          ) : (
            <span />
          )}
          <span className="text-muted-foreground">
            Page {page} of {pageCount}
          </span>
          {page < pageCount ? (
            <LinkButton href={href(account, page + 1)} variant="outline">
              Older
            </LinkButton>
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  );
}

function Entry({ row }: { row: JournalRow }) {
  const quantity = row.quantity
    ? ` ${formatQuantity(row.quantity)} ${row.unitLabel ?? "units"}`
    : "";
  // A fee charged on its own has no other amount.
  const isFee = row.type === "withdrawal" && Number(row.amount) === 0;
  const details = [
    formatDate(row.date),
    row.holdingName ? row.accountName : null,
    Number(row.fee) > 0 && !isFee ? `fee ${formatMoney(row.fee, "MYR")}` : null,
    row.source === "luno" ? "imported" : null,
    row.external && Number(row.amount) > 0
      ? row.type === "buy"
        ? "paid with new money"
        : "money taken out"
      : null,
  ].filter(Boolean);
  return (
    <li className="relative flex items-start justify-between gap-4 py-4">
      <div className="min-w-0">
        <Link
          href={`/journal/${row.id}`}
          className="text-base font-medium break-words after:absolute after:inset-0 hover:underline"
        >
          {entryLabel(row.type, row.amount)}
          {quantity}
          {row.holdingName ? `, ${row.holdingName}` : `, ${row.accountName}`}
        </Link>
        <p className="text-muted-foreground">{details.join(", ")}</p>
        {row.notes && (
          <p className="mt-1 break-words whitespace-pre-line">{row.notes}</p>
        )}
      </div>
      <p className="shrink-0 text-base font-medium">
        {formatMoney(isFee ? row.fee : row.amount, "MYR")}
      </p>
    </li>
  );
}
