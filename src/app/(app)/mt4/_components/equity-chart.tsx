"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  formatAxisMoney,
  formatDateTime,
  formatDay,
  formatMoney,
} from "@/lib/format";
import type { Range } from "@/lib/mt4/dashboard-params";

type Point = { capturedAt: Date; equity: string; balance: string };

// Balance only jumps when a trade closes or money moves, so it is drawn in steps.
const SERIES = [
  {
    key: "equity",
    name: "Equity",
    color: "var(--series-equity)",
    curve: "linear",
  },
  {
    key: "balance",
    name: "Balance",
    color: "var(--series-balance)",
    curve: "stepAfter",
  },
] as const;

const DAY = 24 * 60 * 60 * 1000;
const MALAYSIA_OFFSET = 8 * 60 * 60 * 1000;
const TICK_DAYS: Record<Range, number> = { "7d": 1, "30d": 5, "90d": 15 };

// Ticks at midnight in Malaysia, so each date label marks the start of its day.
function dayTicks(start: number, end: number, stepDays: number) {
  const ticks: number[] = [];
  const first =
    Math.ceil((start + MALAYSIA_OFFSET) / DAY) * DAY - MALAYSIA_OFFSET;
  for (let t = first; t <= end; t += stepDays * DAY) ticks.push(t);
  return ticks;
}

function LineKey({ color }: { color: string }) {
  return (
    <span
      aria-hidden
      className="inline-block h-0.5 w-4 rounded-full"
      style={{ background: color }}
    />
  );
}

export function EquityChart({
  points,
  currency,
  range,
}: {
  points: Point[];
  currency: string;
  range: Range;
}) {
  if (points.length < 2) {
    return (
      <p className="py-16 text-center text-muted-foreground">
        Not enough readings in this period to draw a chart.
      </p>
    );
  }

  // Numbers are only for drawing. Displayed values use the exact strings.
  const data = points.map((point) => ({
    time: point.capturedAt.getTime(),
    equity: Number(point.equity),
    balance: Number(point.balance),
    point,
  }));
  const ticks = dayTicks(
    data[0].time,
    data[data.length - 1].time,
    TICK_DAYS[range],
  );

  return (
    <>
      <ul className="flex gap-5 text-sm text-muted-foreground">
        {SERIES.map(({ key, name, color }) => (
          <li key={key} className="flex items-center gap-2">
            <LineKey color={color} />
            {name}
          </li>
        ))}
      </ul>

      <div className="mt-4 h-72 sm:h-80">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={data}
            margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
          >
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="time"
              type="number"
              scale="time"
              domain={["dataMin", "dataMax"]}
              ticks={ticks}
              tickFormatter={formatDay}
              tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
              tickLine={false}
              axisLine={{ stroke: "var(--axis)" }}
              tickMargin={8}
              minTickGap={16}
            />
            <YAxis
              domain={["auto", "auto"]}
              tickFormatter={formatAxisMoney}
              tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
              tickLine={false}
              axisLine={false}
              width="auto"
            />
            <Tooltip
              cursor={{ stroke: "var(--axis)" }}
              content={({ active, payload }) => {
                const point: Point | undefined = payload?.[0]?.payload?.point;
                if (!active || !point) return null;
                return (
                  <div className="rounded-lg border border-border bg-card px-3 py-2 text-sm shadow-md">
                    <p className="text-muted-foreground">
                      {formatDateTime(point.capturedAt)}
                    </p>
                    {SERIES.map(({ key, name, color }) => (
                      <p key={key} className="mt-1 flex items-center gap-2">
                        <LineKey color={color} />
                        <span className="font-medium">
                          {formatMoney(point[key], currency)}
                        </span>
                        <span className="text-muted-foreground">{name}</span>
                      </p>
                    ))}
                  </div>
                );
              }}
            />
            {/* Equity is drawn last, so it stays on top where the lines meet. */}
            {[...SERIES].reverse().map(({ key, name, color, curve }) => (
              <Line
                key={key}
                type={curve}
                dataKey={key}
                name={name}
                stroke={color}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, stroke: "var(--card)", strokeWidth: 2 }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      <details className="mt-4 border-t border-border pt-2 text-sm">
        <summary className="cursor-pointer py-3 text-muted-foreground hover:text-foreground">
          Show as table
        </summary>
        <div className="max-h-80 overflow-auto" tabIndex={0}>
          <table className="w-full text-right tabular-nums">
            <thead className="sticky top-0 bg-card text-muted-foreground">
              <tr>
                <th scope="col" className="py-2 text-left font-normal">
                  Time (Malaysia)
                </th>
                {SERIES.map(({ key, name }) => (
                  <th key={key} scope="col" className="py-2 pl-3 font-normal">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...data].reverse().map(({ time, point }) => (
                <tr key={time} className="border-t border-border">
                  <td className="py-2 text-left">{formatDateTime(time)}</td>
                  {SERIES.map(({ key }) => (
                    <td key={key} className="py-2 pl-3">
                      {formatMoney(point[key], currency)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
