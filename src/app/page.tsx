import { AccountSummary } from "./_components/account-summary";
import { EquityChart } from "./_components/equity-chart";
import { RangePicker } from "./_components/range-picker";
import { getDashboard } from "@/db/queries/dashboard";
import { formatDateTime } from "@/lib/format";
import { rangeSchema } from "@/lib/range";

export default async function DashboardPage({ searchParams }: PageProps<"/">) {
  const range = rangeSchema.parse((await searchParams).range);
  const dashboard = await getDashboard(range);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-10">
      <header className="flex flex-col gap-4">
        <p className="text-lg font-semibold tracking-tight text-gold">Aurum</p>
        {dashboard && (
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-xl font-semibold">
                  {dashboard.account.label}
                </h1>
                <span className="rounded-md border border-axis px-2 py-0.5 text-xs font-medium">
                  Demo
                </span>
              </div>
              <p className="text-sm text-muted">{dashboard.account.broker}</p>
            </div>
            {dashboard.latest && (
              <p className="text-sm text-muted">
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
          text="Account figures will appear here once an MT4 demo account is added."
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
            <div className="rounded-xl border border-line bg-surface p-4 sm:p-6">
              <EquityChart
                points={dashboard.points}
                currency={dashboard.account.currency}
                range={range}
              />
            </div>
          </section>
        </>
      )}
    </main>
  );
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <section className="rounded-xl border border-line bg-surface px-6 py-16 text-center">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-2 text-muted">{text}</p>
    </section>
  );
}
