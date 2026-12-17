import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import type { Dashboard } from "@/db/queries/mt4-dashboard";
import { formatMoney, formatPercent } from "@/lib/format";

type Props = {
  latest: NonNullable<Dashboard["latest"]>;
  currency: string;
};

function FloatingProfit({
  value,
  currency,
}: {
  value: string;
  currency: string;
}) {
  const amount = Number(value); // only for the sign; the text stays exact
  const [Icon, word, color] =
    amount > 0
      ? ([TrendingUp, "floating profit", "text-profit"] as const)
      : amount < 0
        ? ([TrendingDown, "floating loss", "text-loss"] as const)
        : ([
            Minus,
            "floating profit or loss",
            "text-muted-foreground",
          ] as const);

  return (
    <p className={`flex items-center gap-2 ${color}`}>
      <Icon aria-hidden className="size-5 shrink-0" />
      <span>
        <span className="font-medium">
          {formatMoney(value, currency, { signed: true })}
        </span>{" "}
        {word}
      </span>
    </p>
  );
}

export function AccountSummary({ latest, currency }: Props) {
  const figures = [
    ["Balance", formatMoney(latest.balance, currency)],
    ["Margin used", formatMoney(latest.margin, currency)],
    ["Free margin", formatMoney(latest.freeMargin, currency)],
    [
      "Margin level",
      latest.marginLevel === null
        ? "No margin in use"
        : formatPercent(latest.marginLevel),
    ],
  ];

  return (
    <Card
      role="region"
      aria-label="Account summary"
      className="text-base sm:[--card-spacing:--spacing(6)]"
    >
      <CardContent>
        <h2 className="text-sm text-muted-foreground">Equity</h2>
        <p className="mt-1 text-4xl font-semibold tracking-tight sm:text-5xl">
          {formatMoney(latest.equity, currency)}
        </p>
        <div className="mt-3">
          <FloatingProfit value={latest.floatingProfit} currency={currency} />
        </div>
        <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-5 border-t border-border pt-5 lg:grid-cols-4">
          {figures.map(([name, value]) => (
            <div key={name}>
              <dt className="text-sm text-muted-foreground">{name}</dt>
              <dd className="mt-1 text-lg font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}
