import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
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
          className={buttonVariants({
            variant: "outline",
            className:
              "text-muted-foreground aria-[current]:border-gold aria-[current]:text-gold",
          })}
        >
          {RANGE_LABELS[range]}
        </Link>
      ))}
    </nav>
  );
}
