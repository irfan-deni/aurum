import { LinkButton } from "@/components/link-button";
import {
  dashboardHref,
  RANGE_LABELS,
  RANGES,
  type DashboardParams,
} from "@/lib/mt4/dashboard-params";

export function RangePicker({ params }: { params: DashboardParams }) {
  return (
    <nav aria-label="Period" className="flex gap-2">
      {RANGES.map((range) => (
        <LinkButton
          key={range}
          href={dashboardHref({ ...params, range, page: 1 })}
          scroll={false}
          aria-current={range === params.range ? "true" : undefined}
          variant="outline"
          className="text-muted-foreground aria-[current]:border-gold aria-[current]:text-gold"
        >
          {RANGE_LABELS[range]}
        </LinkButton>
      ))}
    </nav>
  );
}
