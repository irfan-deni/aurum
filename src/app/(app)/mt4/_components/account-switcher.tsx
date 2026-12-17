import { LinkButton } from "@/components/link-button";
import type { Dashboard } from "@/db/queries/mt4-dashboard";
import {
  dashboardHref,
  type DashboardParams,
} from "@/lib/mt4/dashboard-params";
import { ModeBadge } from "./mode-badge";

export function AccountSwitcher({
  accounts,
  selectedId,
  params,
}: {
  accounts: Dashboard["accounts"];
  selectedId: string;
  params: DashboardParams;
}) {
  if (accounts.length < 2) return null;
  return (
    <nav aria-label="Account" className="flex flex-wrap gap-2">
      {accounts.map(({ id, label, mode }) => (
        <LinkButton
          key={id}
          href={dashboardHref({ ...params, account: id, page: 1 })}
          aria-current={id === selectedId ? "true" : undefined}
          variant="outline"
          className="text-muted-foreground aria-[current]:border-gold aria-[current]:text-foreground"
        >
          {label}
          <ModeBadge mode={mode} />
        </LinkButton>
      ))}
    </nav>
  );
}
