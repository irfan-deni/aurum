import type { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Dashboard } from "@/db/queries/mt4-dashboard";
import { formatDateTime, formatPrice } from "@/lib/format";
import { Profit } from "../../_components/profit";

type Column<Row> = {
  name: string;
  cell: (row: Row) => ReactNode;
  align?: "right";
};

// A table on wider screens, stacked rows on phones.
function TradeList<Row extends { ticket: number }>({
  rows,
  columns,
  heading,
  profit,
  empty,
}: {
  rows: Row[];
  columns: Column<Row>[];
  heading: (row: Row) => ReactNode;
  profit: (row: Row) => ReactNode;
  empty: string;
}) {
  if (rows.length === 0) {
    return (
      <Card>
        <CardContent className="py-6 text-center text-base text-muted-foreground">
          {empty}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="py-0">
      <ul className="divide-y md:hidden">
        {rows.map((row) => (
          <li key={row.ticket} className="p-4">
            <p className="flex justify-between gap-4 text-base font-medium">
              <span>{heading(row)}</span>
              {profit(row)}
            </p>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
              {columns.map(({ name, cell }) => (
                <div key={name}>
                  <dt className="text-muted-foreground">{name}</dt>
                  <dd>{cell(row)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>

      <div className="hidden px-4 md:block">
        <Table className="tabular-nums">
          <TableHeader>
            <TableRow>
              <TableHead>Trade</TableHead>
              {columns.map(({ name, align }) => (
                <TableHead
                  key={name}
                  className={align === "right" ? "text-right" : undefined}
                >
                  {name}
                </TableHead>
              ))}
              <TableHead className="text-right">Net profit</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.ticket}>
                <TableCell className="font-medium">{heading(row)}</TableCell>
                {columns.map(({ name, cell, align }) => (
                  <TableCell
                    key={name}
                    className={align === "right" ? "text-right" : undefined}
                  >
                    {cell(row)}
                  </TableCell>
                ))}
                <TableCell className="text-right font-medium">
                  {profit(row)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
}

const tradeHeading = (row: {
  side: "buy" | "sell";
  lots: string;
  symbol: string;
}) => `${row.side === "buy" ? "Buy" : "Sell"} ${row.lots} ${row.symbol}`;

const priceOrNone = (value: string | null) =>
  value === null ? "None" : formatPrice(value);

export function OpenPositions({
  positions,
  currency,
}: {
  positions: Dashboard["positions"];
  currency: string;
}) {
  return (
    <TradeList
      rows={positions}
      empty="No open positions."
      heading={tradeHeading}
      profit={(p) => <Profit value={p.netProfit} currency={currency} />}
      columns={[
        { name: "Opened", cell: (p) => formatDateTime(p.openedAt) },
        {
          name: "Open price",
          cell: (p) => formatPrice(p.openPrice),
          align: "right",
        },
        {
          name: "Current price",
          cell: (p) => formatPrice(p.currentPrice),
          align: "right",
        },
        {
          name: "Stop loss",
          cell: (p) => priceOrNone(p.stopLoss),
          align: "right",
        },
        {
          name: "Take profit",
          cell: (p) => priceOrNone(p.takeProfit),
          align: "right",
        },
      ]}
    />
  );
}

export function ClosedTrades({
  trades,
  currency,
}: {
  trades: Dashboard["trades"];
  currency: string;
}) {
  return (
    <TradeList
      rows={trades}
      empty="No trades closed in this period."
      heading={tradeHeading}
      profit={(t) => <Profit value={t.netProfit} currency={currency} />}
      columns={[
        { name: "Closed", cell: (t) => formatDateTime(t.closedAt) },
        {
          name: "Open price",
          cell: (t) => formatPrice(t.openPrice),
          align: "right",
        },
        {
          name: "Close price",
          cell: (t) => formatPrice(t.closePrice),
          align: "right",
        },
      ]}
    />
  );
}
