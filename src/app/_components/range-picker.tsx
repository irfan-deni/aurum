import Link from "next/link";
import { RANGE_LABELS, RANGES, type Range } from "@/lib/range";

export function RangePicker({ selected }: { selected: Range }) {
  return (
    <nav aria-label="Chart period" className="flex gap-2">
      {RANGES.map((range) => (
        <Link
          key={range}
          href={`/?range=${range}`}
          scroll={false}
          aria-current={range === selected ? "true" : undefined}
          className="flex min-h-11 items-center rounded-lg border border-line px-4 text-sm text-muted hover:text-foreground aria-[current]:border-gold aria-[current]:font-medium aria-[current]:text-gold"
        >
          {RANGE_LABELS[range]}
        </Link>
      ))}
    </nav>
  );
}
