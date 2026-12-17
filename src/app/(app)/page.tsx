import { EmptyState } from "./_components/empty-state";
import { AccountSummary } from "./_components/account-summary";
import { EquityChart } from "./_components/equity-chart";
import { RangePicker } from "./_components/range-picker";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { getDashboard } from "@/db/queries/dashboard";
import { formatDateTime } from "@/lib/format";
import { rangeSchema } from "@/lib/range";

export default async function DashboardPage({ searchParams }: PageProps<"/">) {
  const range = rangeSchema.parse((await searchParams).range);
  const dashboard = await getDashboard(range);

  return (
    <>
      <header className="flex flex-col gap-4">
        {dashboard && (
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-xl font-semibold">
                  {dashboard.account.label}
                </h1>
                <Badge
                  variant={
                    dashboard.account.mode === "live" ? "default" : "outline"
                  }
                >
                  {dashboard.account.mode === "live" ? "Live" : "Demo"}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                {dashboard.account.broker}
              </p>
            </div>
            {dashboard.latest && (
              <p className="text-sm text-muted-foreground">
                Last reading {formatDateTime(dashboard.latest.capturedAt)}{" "}
                (Malaysia)
              </p>
            )}
          </div>
        )}
      </header>

      {!dashboard ? (
        <EmptyState
          title="No account yet"
          text="Account figures will appear here once an MT4 account is added."
        />
      ) : !dashboard.latest ? (
        <EmptyState
          title="No readings yet"
          text="Figures will appear here after MT4 sends its first reading."
        />
      ) : (
        <>
          <AccountSummary
            latest={dashboard.latest}
            currency={dashboard.account.currency}
          />
          <section
            aria-labelledby="history-heading"
            className="flex flex-col gap-4"
          >
            <h2 id="history-heading" className="text-lg font-semibold">
              Equity and balance
            </h2>
            <RangePicker selected={range} />
            <Card className="sm:[--card-spacing:--spacing(6)]">
              <CardContent>
                <EquityChart
                  points={dashboard.points}
                  currency={dashboard.account.currency}
                  range={range}
                />
              </CardContent>
            </Card>
          </section>
        </>
      )}
    </>
  );
}
