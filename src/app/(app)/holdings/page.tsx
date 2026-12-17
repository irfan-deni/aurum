import type { Metadata } from "next";
import { DeleteButton } from "@/components/delete-button";
import { LinkButton } from "@/components/link-button";
import { getPortfolio } from "@/db/queries/wealth";
import { LunoAutoSync } from "../_components/luno-auto-sync";
import { EmptyState } from "../_components/empty-state";
import { PlatformCard } from "../_components/platform-card";
import { removePlatform } from "./actions";

export const metadata: Metadata = { title: "Holdings | Aurum" };

export default async function HoldingsPage() {
  const { accounts } = await getPortfolio();

  if (accounts.length === 0) {
    return (
      <EmptyState
        title="No platforms yet"
        text="A platform is where the money is, such as Luno, ASNB or your bank."
      >
        <div className="flex flex-wrap justify-center gap-2">
          <LinkButton href="/holdings/new-platform">Add platform</LinkButton>
          <LinkButton href="/holdings/luno" variant="outline">
            Connect Luno
          </LinkButton>
        </div>
      </EmptyState>
    );
  }

  const luno = accounts.find((account) => account.luno)?.luno;
  return (
    <>
      <h1 className="text-xl font-semibold">Holdings</h1>
      <div className="flex flex-wrap gap-2">
        {accounts.some((a) => a.holdings.some((h) => !h.isAutomatic)) && (
          <LinkButton href="/holdings/values">Update values</LinkButton>
        )}
        <LinkButton href="/holdings/new-platform" variant="outline">
          Add platform
        </LinkButton>
        {!luno && (
          <LinkButton href="/holdings/luno" variant="outline">
            Connect Luno
          </LinkButton>
        )}
      </div>
      {luno && <LunoAutoSync isDue={luno.isDue} />}
      {accounts.map((account) => (
        <PlatformCard key={account.id} account={account}>
          {!account.luno && (
            <div className="mt-4 flex flex-wrap gap-2">
              <LinkButton
                href={`/holdings/new?platform=${account.id}`}
                variant="outline"
              >
                Add holding
              </LinkButton>
              {account.holdings.length === 0 && Number(account.cash) === 0 && (
                <DeleteButton
                  action={removePlatform.bind(null, account.id)}
                  label="Delete platform"
                  title={`Delete ${account.name}?`}
                  text="It is removed from Aurum only. Your real account is not affected."
                />
              )}
            </div>
          )}
        </PlatformCard>
      ))}
    </>
  );
}
