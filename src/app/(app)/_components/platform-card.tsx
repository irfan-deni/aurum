import Link from "next/link";
import type { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";
import type {
  LunoStatus,
  PortfolioAccount,
  PortfolioHolding,
} from "@/db/queries/wealth";
import {
  formatDate,
  formatDateTime,
  formatMoney,
  formatQuantity,
  formatUnitPrice,
} from "@/lib/format";
import { GOLD } from "@/lib/prices/sources";
import { PLATFORM_LABELS } from "@/lib/wealth/options";
import { Profit } from "./profit";

const isZero = (value: string) => Number(value) === 0;

function priceNote(holding: PortfolioHolding) {
  const { latestValuation: latest, tracking, quantity, unitLabel } = holding;
  if (tracking === "value") {
    return latest
      ? `Value entered ${formatDate(latest.date)}`
      : "No value entered yet, shown at cost";
  }
  if (isZero(quantity)) return "None held";
  const held = `${formatQuantity(quantity)} ${unitLabel ?? "units"}`;
  const from = !holding.isAutomatic
    ? ""
    : holding.priceSource === GOLD
      ? ". Estimate from Bank Negara's gold price"
      : ", from Luno";
  return latest
    ? `${held} at ${formatUnitPrice(latest.value)} on ${formatDate(latest.date)}${from}`
    : `${held}. No price entered yet, shown at cost`;
}

function LunoNote({ luno }: { luno: LunoStatus }) {
  const attention = luno.problem
    ? "The last sync did not work."
    : luno.toCheck > 0
      ? `${luno.toCheck} ${luno.toCheck === 1 ? "transaction needs" : "transactions need"} checking.`
      : luno.differences.length > 0
        ? "Totals do not match Luno."
        : null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4">
      <p className="text-muted-foreground">
        {luno.syncedAt
          ? `Synced ${formatDateTime(luno.syncedAt)}`
          : "Not synced yet"}
        {attention && (
          <span className="block font-medium text-foreground">{attention}</span>
        )}
      </p>
      <Link
        href="/holdings/luno"
        className="inline-flex min-h-11 items-center font-medium underline underline-offset-4"
      >
        Luno sync
      </Link>
    </div>
  );
}

// One platform with its cash and holdings.
export function PlatformCard({
  account,
  children,
}: {
  account: PortfolioAccount;
  children?: ReactNode;
}) {
  const cash = Number(account.cash); // only for the sign
  const showCash = cash !== 0 || account.holdings.length === 0;
  return (
    <Card>
      <CardContent className="flex flex-col gap-1">
        <h3 className="text-base font-semibold">{account.name}</h3>
        {account.name !== PLATFORM_LABELS[account.platform] && (
          <p className="text-muted-foreground">
            {PLATFORM_LABELS[account.platform]}
          </p>
        )}
        {account.luno && <LunoNote luno={account.luno} />}
        <ul className="divide-y">
          {account.holdings.map((holding) => (
            <li
              key={holding.id}
              className="relative flex items-start justify-between gap-4 py-3"
            >
              <div className="min-w-0">
                <Link
                  href={`/holdings/${holding.id}`}
                  className="text-base font-medium break-words after:absolute after:inset-0 hover:underline"
                >
                  {holding.name}
                </Link>
                <p className="text-muted-foreground">{priceNote(holding)}</p>
                {holding.isOld && (
                  <p className="font-medium">
                    {holding.isAutomatic
                      ? "This price has not updated for over 3 days."
                      : "Over 30 days old. Update it for a correct total."}
                  </p>
                )}
              </div>
              <div className="shrink-0 text-right">
                <p className="text-base font-medium">
                  {formatMoney(holding.value, "MYR")}
                </p>
                {holding.latestValuation && !isZero(holding.value) && (
                  <p>
                    <Profit value={holding.profit} currency="MYR" />
                  </p>
                )}
              </div>
            </li>
          ))}
          {showCash && (
            <li className="flex items-start justify-between gap-4 py-3 last:pb-0">
              <div>
                <p className="text-base">Cash</p>
                {cash < 0 && (
                  <p className="font-medium">
                    Below zero. A deposit may be missing from the journal.
                  </p>
                )}
              </div>
              <p className="shrink-0 text-base">
                {formatMoney(account.cash, "MYR")}
              </p>
            </li>
          )}
        </ul>
        {children}
      </CardContent>
    </Card>
  );
}
