import type { Metadata } from "next";
import { DeleteButton } from "@/components/delete-button";
import { Card, CardContent } from "@/components/ui/card";
import { getLunoChecks, lunoIsSetUp, PROBLEM_TEXT } from "@/db/queries/luno";
import { getPortfolio, type LunoStatus } from "@/db/queries/wealth";
import {
  formatDate,
  formatDateTime,
  formatMoney,
  formatQuantity,
} from "@/lib/format";
import type { LunoCheck } from "@/lib/luno/journal";
import { sourceUnit } from "@/lib/prices/sources";
import { EmptyState } from "../../_components/empty-state";
import { LunoAutoSync } from "../../_components/luno-auto-sync";
import { disconnect } from "./actions";
import { CheckForm } from "./check-form";
import { ConnectForm } from "./connect-form";
import { SyncButton } from "./sync-button";

export const metadata: Metadata = { title: "Luno | Aurum" };

// The first sync can bring in years of history.
export const maxDuration = 60;

const withUnit = (asset: string, value: string) =>
  asset === "MYR"
    ? formatMoney(value, "MYR")
    : `${formatQuantity(value)} ${sourceUnit(asset)}`;

export default async function LunoPage() {
  const [portfolio, checks] = await Promise.all([
    getPortfolio(),
    getLunoChecks(),
  ]);
  const luno = portfolio.accounts.find((account) => account.luno)?.luno;

  if (!lunoIsSetUp()) {
    return (
      <EmptyState
        title="Luno sync is not set up"
        text="LUNO_KEY_SECRET is missing from the server's settings."
      />
    );
  }
  if (!luno) return <Connect />;

  return (
    <>
      <h1 className="text-xl font-semibold">Luno sync</h1>
      <LunoAutoSync isDue={luno.isDue} />
      <Status luno={luno} />

      {checks && checks.length > 0 && (
        <section aria-labelledby="checks" className="flex flex-col gap-3">
          <div>
            <h2 id="checks" className="text-lg font-semibold">
              To check
            </h2>
            <p className="text-muted-foreground">
              Luno does not say what these were worth in RM. They are left out
              of your totals until you do.
            </p>
          </div>
          <Card>
            <CardContent>
              <ul className="-my-4 divide-y">
                {checks.map((check) => (
                  <Check key={check.reference} check={check} />
                ))}
              </ul>
            </CardContent>
          </Card>
        </section>
      )}

      <section aria-labelledby="key" className="flex flex-col gap-3">
        <h2 id="key" className="text-lg font-semibold">
          Your key
        </h2>
        <details
          open={luno.problem === "refused"}
          className="[&[open]>summary]:mb-3"
        >
          <summary className="min-h-11 cursor-pointer content-center font-medium">
            Replace the key
          </summary>
          <ConnectForm submitLabel="Replace key" />
        </details>
        <p className="text-muted-foreground">
          Disconnecting deletes the key from Aurum. Delete it in the Luno app
          too.
        </p>
        <div className="flex flex-wrap gap-2">
          <DeleteButton
            action={disconnect.bind(null, false)}
            label="Disconnect, keep entries"
            title="Disconnect Luno?"
            text="The key is deleted. Entries already imported stay, and you can then edit them yourself."
          />
          <DeleteButton
            action={disconnect.bind(null, true)}
            label="Disconnect and remove entries"
            title="Disconnect Luno and remove its entries?"
            text="The key, the Luno platform, its entries and your notes on them are deleted from Aurum. Your Luno account is not affected."
          />
        </div>
      </section>
    </>
  );
}

function Status({ luno }: { luno: LunoStatus }) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-4 text-base">
        <div>
          <p>
            {luno.syncedAt
              ? `Last synced ${formatDateTime(luno.syncedAt)}. Aurum updates when you open it, at most once an hour.`
              : "Your history has not been brought in yet."}
          </p>
          {luno.problem && (
            <p className="mt-2 font-medium">{PROBLEM_TEXT[luno.problem]}</p>
          )}
          {luno.syncedAt &&
            (luno.differences.length === 0 ? (
              <p className="mt-2">
                Aurum&apos;s totals match your Luno balances.
              </p>
            ) : (
              <div className="mt-2">
                <p className="font-medium">
                  Aurum&apos;s totals do not match Luno yet.
                </p>
                <ul>
                  {luno.differences.map((d) => (
                    <li key={d.asset}>
                      Luno has {withUnit(d.asset, d.luno)}, Aurum has{" "}
                      {withUnit(d.asset, d.aurum)}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
        </div>
        <SyncButton />
      </CardContent>
    </Card>
  );
}

const SHAPES: Record<
  LunoCheck["shape"],
  { title: string; label: string; hint: string }
> = {
  in: {
    title: "Coins received",
    label: "Worth when received (RM)",
    hint: "Counts as money you put in. Enter 0 if it was a free gift or reward.",
  },
  out: {
    title: "Coins sent",
    label: "Worth when sent (RM)",
    hint: "Counts as money you took out of Luno.",
  },
  swap: {
    title: "One coin swapped for another",
    label: "Worth at the time (RM)",
    hint: "Counts as selling the first coin and buying the second.",
  },
  unsupported: { title: "Not recognised", label: "", hint: "" },
};

function Check({ check }: { check: LunoCheck }) {
  const { title, label, hint } = SHAPES[check.shape];
  return (
    <li className="py-4">
      <p className="text-base font-medium">{title}</p>
      <p>
        {check.moves
          .map(
            ({ asset, amount }) =>
              `${withUnit(asset, amount.replace("-", ""))} ${amount.startsWith("-") ? "out" : "in"}`,
          )
          .join(", ")}
      </p>
      <p className="break-words text-muted-foreground">
        {formatDate(check.date)}
        {check.description && `, ${check.description}`}
      </p>
      {check.shape === "unsupported" ? (
        <p className="mt-2">
          Aurum does not know this kind of Luno transaction, so it is left out
          and your totals will differ from Luno.
        </p>
      ) : (
        <CheckForm reference={check.reference} label={label} hint={hint} />
      )}
    </li>
  );
}

function Connect() {
  return (
    <>
      <div>
        <h1 className="text-xl font-semibold">Connect Luno</h1>
        <p className="text-muted-foreground">
          Aurum brings in your Luno history and keeps it up to date. It can only
          look: it has no way to trade or withdraw.
        </p>
      </div>
      <Card>
        <CardContent className="text-base">
          <h2 className="font-semibold">Create a key in Luno</h2>
          <ol className="mt-2 flex list-decimal flex-col gap-2 pl-5">
            <li>
              In Luno, open Profile, then Security, then API keys, and choose to
              create one.
            </li>
            <li>
              Choose <span className="font-medium">Read-only access</span>. Do
              not choose anything that can trade, send or withdraw.
            </li>
            <li>Approve the key if Luno asks you to.</li>
            <li>
              Copy the key ID and secret into the boxes below. Luno shows the
              secret only once.
            </li>
          </ol>
          <p className="mt-4">
            Aurum cannot check what a key is allowed to do, so please make sure
            it is read-only.
          </p>
        </CardContent>
      </Card>
      <ConnectForm submitLabel="Connect Luno" />
    </>
  );
}
