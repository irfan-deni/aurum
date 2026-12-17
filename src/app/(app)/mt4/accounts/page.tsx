import type { Metadata } from "next";
import { Card, CardContent } from "@/components/ui/card";
import { listAccounts } from "@/db/queries/mt4-accounts";
import { formatDateTime } from "@/lib/format";
import { ModeBadge } from "../_components/mode-badge";
import { AddAccountForm } from "./add-account-form";
import { TokenControls } from "./token-controls";

export const metadata: Metadata = { title: "MT4 accounts | Aurum" };

export default async function AccountsPage() {
  const accounts = await listAccounts();

  return (
    <>
      <h1 className="text-xl font-semibold">MT4 accounts</h1>

      {accounts.map((account) => (
        <Card key={account.id}>
          <CardContent className="flex flex-col gap-4">
            <div>
              <div className="flex items-center gap-3">
                <h2 className="text-base font-semibold">{account.label}</h2>
                <ModeBadge mode={account.mode} />
              </div>
              <p className="text-muted-foreground">
                {account.login} on {account.server}, {account.broker},{" "}
                {account.currency}
              </p>
            </div>
            <p>
              {!account.tokenCreatedAt
                ? "Not connected. Create a token, then enter it in the Aurum Expert Advisor in MT4."
                : account.tokenLastUsedAt
                  ? `Connected. MT4 last sent data ${formatDateTime(account.tokenLastUsedAt)}.`
                  : `Token created ${formatDateTime(account.tokenCreatedAt)}. Waiting for MT4 to use it.`}
            </p>
            <TokenControls
              accountId={account.id}
              hasToken={account.tokenCreatedAt !== null}
            />
          </CardContent>
        </Card>
      ))}

      <AddAccountForm />
    </>
  );
}
