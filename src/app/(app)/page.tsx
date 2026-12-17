import { Check } from "lucide-react";
import type { Metadata } from "next";
import { LinkButton } from "@/components/link-button";
import { Card, CardContent } from "@/components/ui/card";
import { getPortfolio, type Portfolio } from "@/db/queries/wealth";
import { formatMoney } from "@/lib/format";
import { CATEGORY_LABELS } from "@/lib/wealth/options";
import { splitByCategory } from "@/lib/wealth/portfolio";
import { LunoAutoSync } from "./_components/luno-auto-sync";
import { PlatformCard } from "./_components/platform-card";
import { Profit } from "./_components/profit";

export const metadata: Metadata = { title: "Overview | Aurum" };

export default async function OverviewPage() {
  const portfolio = await getPortfolio();
  const luno = portfolio.accounts.find((account) => account.luno)?.luno;
  const autoSync = luno && <LunoAutoSync isDue={luno.isDue} />;
  if (!portfolio.hasTransactions) {
    return (
      <>
        {autoSync}
        <FirstSteps portfolio={portfolio} />
      </>
    );
  }

  const figures = [
    ["Money put in", formatMoney(portfolio.putIn, "MYR")],
    ["Money taken out", formatMoney(portfolio.takenOut, "MYR")],
    [
      "Total profit",
      <Profit key="profit" value={portfolio.profit} currency="MYR" />,
    ],
  ] as const;

  return (
    <>
      <Card
        role="region"
        aria-label="Net worth"
        className="text-base sm:[--card-spacing:--spacing(6)]"
      >
        <CardContent>
          <h1 className="text-sm text-muted-foreground">Net worth</h1>
          <p className="mt-1 text-4xl font-semibold tracking-tight sm:text-5xl">
            {formatMoney(portfolio.netWorth, "MYR")}
          </p>
          <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-5 border-t pt-5 sm:grid-cols-3">
            {figures.map(([name, value]) => (
              <div key={name}>
                <dt className="text-sm text-muted-foreground">{name}</dt>
                <dd className="mt-1 text-lg font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        <LinkButton href="/journal/new">Add entry</LinkButton>
        <LinkButton href="/holdings/values" variant="outline">
          Update values
        </LinkButton>
      </div>
      {autoSync}

      <CategorySplit portfolio={portfolio} />

      <section aria-labelledby="platforms" className="flex flex-col gap-3">
        <h2 id="platforms" className="text-lg font-semibold">
          By platform
        </h2>
        {portfolio.accounts.map((account) => (
          <PlatformCard key={account.id} account={account} />
        ))}
        <p className="text-sm text-muted-foreground">
          MT4 accounts are not part of these totals.
        </p>
      </section>
    </>
  );
}

function CategorySplit({ portfolio }: { portfolio: Portfolio }) {
  const split = splitByCategory(
    portfolio.accounts.flatMap((account) => [
      { name: "Cash", value: account.cash },
      ...account.holdings.map((h) => ({
        name: CATEGORY_LABELS[h.category],
        value: h.value,
      })),
    ]),
  );
  if (split.length === 0) return null;
  return (
    <section aria-labelledby="split" className="flex flex-col gap-3">
      <h2 id="split" className="text-lg font-semibold">
        What you own
      </h2>
      <Card>
        <CardContent>
          <ul className="flex flex-col gap-4 text-base">
            {split.map(({ name, value, percent }) => (
              <li key={name}>
                <p className="flex flex-wrap justify-between gap-x-4">
                  <span className="font-medium">{name}</span>
                  <span>
                    {formatMoney(value, "MYR")}{" "}
                    <span className="inline-block w-14 text-right text-muted-foreground">
                      {percent}%
                    </span>
                  </span>
                </p>
                <div aria-hidden className="mt-2 h-2 rounded-r-sm bg-muted">
                  <div
                    className="h-full min-w-0.5 rounded-r-sm bg-(--series-equity)"
                    style={{ width: `${percent}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </section>
  );
}

function FirstSteps({ portfolio }: { portfolio: Portfolio }) {
  const hasPlatform = portfolio.accounts.length > 0;
  const hasHolding = portfolio.accounts.some((a) => a.holdings.length > 0);
  const steps = [
    {
      title: "Add a platform",
      text: "Where the money is, such as Luno, ASNB or your bank.",
      done: hasPlatform,
      href: "/holdings/new-platform",
      ready: true,
    },
    {
      title: "Add a holding",
      text: "What you own there, such as Bitcoin, gold or ASB. Skip this for plain cash.",
      done: hasHolding,
      href: "/holdings/new",
      ready: hasPlatform,
    },
    {
      title: "Add your first entry",
      text: "What you paid for a holding, or the cash you have in the bank.",
      done: false,
      href: "/journal/new",
      ready: hasPlatform,
    },
  ];
  const next = steps.find((step) => !step.done);

  return (
    <>
      <div>
        <h1 className="text-xl font-semibold">Set up your overview</h1>
        <p className="text-muted-foreground">
          Each login sees only its own entries.
        </p>
      </div>
      <Card>
        <CardContent>
          <ol className="divide-y text-base">
            {steps.map((step, index) => (
              <li
                key={step.title}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-4 first:pt-0 last:pb-0"
              >
                <div>
                  <h2 className="font-semibold">
                    {index + 1}. {step.title}
                  </h2>
                  <p className="text-muted-foreground">{step.text}</p>
                </div>
                {step.done ? (
                  <p className="flex items-center gap-2 font-medium">
                    <Check aria-hidden className="size-5" /> Done
                  </p>
                ) : (
                  step.ready && (
                    <LinkButton
                      href={step.href}
                      variant={step === next ? "default" : "outline"}
                    >
                      {step.title}
                    </LinkButton>
                  )
                )}
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </>
  );
}
