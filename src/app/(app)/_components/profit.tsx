import { formatMoney } from "@/lib/format";

// The sign carries the meaning; colour only reinforces it.
export function Profit({
  value,
  currency,
}: {
  value: string;
  currency: string;
}) {
  const amount = Number(value); // only for the sign; the text stays exact
  const color =
    amount > 0 ? "text-profit" : amount < 0 ? "text-loss" : undefined;
  return (
    <span className={color}>
      {formatMoney(value, currency, { signed: true })}
    </span>
  );
}
