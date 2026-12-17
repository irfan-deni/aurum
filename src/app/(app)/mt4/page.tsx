import { TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { LinkButton } from "@/components/link-button";
import { Card, CardContent } from "@/components/ui/card";
import { getDashboard } from "@/db/queries/mt4-dashboard";
import {
  dashboardHref,
  parseDashboardParams,
  RANGE_LABELS,
} from "@/lib/mt4/dashboard-params";
import { formatDateTime } from "@/lib/format";
import { AccountSummary } from "./_components/account-summary";
import { AccountSwitcher } from "./_components/account-switcher";
import { AutoRefresh } from "./_components/auto-refresh";
import { EmptyState } from "../_components/empty-state";
import { EquityChart } from "./_components/equity-chart";
import { ModeBadge } from "./_components/mode-badge";
import { Profit } from "../_components/profit";
import { RangePicker } from "./_components/range-picker";
import { ClosedTrades, OpenPositions } from "./_components/trade-lists";

export const metadata: Metadata = { title: "MT4 | Aurum" };

export default async function Mt4Page({ searchParams }: PageProps<"/mt4">) {
  const params = parseDashboardParams(await searchParams);
  const dashboard = await getDashboard(params);

  if (!dashboard) {
    return (
      <EmptyState
        title="No account yet"
        text="Add an MT4 account to start seeing its figures here."
      >
        <LinkButton href="/mt4/accounts">Add account</LinkButton>
      </EmptyState>
    );
  }

  const { accounts, account, latest, positions, points, trades } = dashboard;
  const { currency } = account;

  return (
    <>
      <AutoRefresh />
      <AccountSwitcher
        accounts={accounts}
        selectedId={account.id}
        params={params}
      />

      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-semibold">{account.label}</h1>
            <ModeBadge mode={account.mode} />
          </div>
          <p className="text-sm text-muted-foreground">{account.broker}</p>
        </div>
        <div className="flex flex-col sm:items-end">
          {latest && (
            <p className="text-sm text-muted-foreground">
              Last reading {formatDateTime(latest.capturedAt)} (Malaysia)
            </p>
          )}
          <Link
            href="/mt4/accounts"
            className="flex min-h-11 items-center text-sm font-medium underline underline-offset-4 sm:min-h-0"
          >
            Manage MT4 accounts
          </Link>
        </div>
      </div>

      {!latest ? (
        <EmptyState
          title="No readings yet"
          text="Figures will appear here after MT4 sends its first reading."
        >
          <LinkButton href="/mt4/accounts" variant="outline">
            Connect MT4
          </LinkButton>
        </EmptyState>
      ) : (
        <>
          {latest.isOverdue && (
            <div
              role="status"
              className="flex gap-3 rounded-xl border border-input bg-card p-4"
            >
              <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
              <p>
                <span className="font-medium">MT4 is offline.</span> These
                figures are from {formatDateTime(latest.capturedAt)} and may
                have changed. Check MT4 directly.
              </p>
            </div>
          )}

          <AccountSummary latest={latest} currency={currency} />

          <section
            aria-labelledby="positions-heading"
            className="flex flex-col gap-3"
          >
            <h2 id="positions-heading" className="text-lg font-semibold">
              Open positions
            </h2>
            <OpenPositions positions={positions} currency={currency} />
          </section>

          <section
            aria-labelledby="history-heading"
            className="flex flex-col gap-4"
          >
            <h2 id="history-heading" className="text-lg font-semibold">
              History
            </h2>
            <RangePicker params={params} />

            <Card className="sm:[--card-spacing:--spacing(6)]">
              <CardContent>
                <EquityChart
                  points={points}
                  currency={currency}
                  range={params.range}
                />
              </CardContent>
            </Card>

            <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4">
              <h3 className="font-semibold">Closed trades</h3>
              <p className="text-muted-foreground">
                <span className="font-medium">
                  <Profit
                    value={dashboard.realisedProfit}
                    currency={currency}
                  />
                </span>{" "}
                from {dashboard.tradeCount}{" "}
                {dashboard.tradeCount === 1 ? "trade" : "trades"} in{" "}
                {RANGE_LABELS[params.range]}
              </p>
            </div>
            <ClosedTrades trades={trades} currency={currency} />
            {dashboard.pageCount > 1 && (
              <nav
                aria-label="Closed trades pages"
                className="flex items-center justify-between gap-4 text-sm"
              >
                <PageLink
                  label="Newer"
                  href={
                    params.page > 1
                      ? dashboardHref({ ...params, page: params.page - 1 })
                      : undefined
                  }
                />
                <span className="text-muted-foreground">
                  Page {params.page} of {dashboard.pageCount}
                </span>
                <PageLink
                  label="Older"
                  href={
                    params.page < dashboard.pageCount
                      ? dashboardHref({ ...params, page: params.page + 1 })
                      : undefined
                  }
                />
              </nav>
            )}
          </section>
        </>
      )}
    </>
  );
}

function PageLink({ label, href }: { label: string; href?: string }) {
  // Keeps its space when there is no page, so the row does not shift.
  if (!href) return <span className="w-20" />;
  return (
    <LinkButton href={href} variant="outline" scroll={false} className="w-20">
      {label}
    </LinkButton>
  );
}
