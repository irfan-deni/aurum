import type { Metadata } from "next";
import Link from "next/link";
import { LinkButton } from "@/components/link-button";
import { Card, CardContent } from "@/components/ui/card";
import { getPortfolio, getZakatSettings } from "@/db/queries/wealth";
import {
  daysBetween,
  formatDate,
  formatMoney,
  todayInMalaysia,
} from "@/lib/format";
import { ZAKAT_RULE_LABELS } from "@/lib/wealth/options";
import {
  estimateZakat,
  NISAB_GRAMS,
  nisabInRinggit,
  zakatDueDate,
} from "@/lib/wealth/zakat";
import { EmptyState } from "../_components/empty-state";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: "Zakat | Aurum" };

const OLD_NISAB_DAYS = 30;
const rm = (value: string) => formatMoney(value, "MYR");

export default async function ZakatPage() {
  const [portfolio, settings] = await Promise.all([
    getPortfolio(),
    getZakatSettings(),
  ]);
  const today = todayInMalaysia();

  if (!portfolio.hasTransactions) {
    return (
      <EmptyState
        title="Nothing to work out yet"
        text="Add what you own first. The zakat estimate is based on it."
      >
        <LinkButton href="/">Set up your overview</LinkButton>
      </EmptyState>
    );
  }

  const nisab = settings
    ? nisabInRinggit(settings.nisabSource, settings.nisabValue)
    : null;
  const items = portfolio.accounts.flatMap((account) => [
    ...account.holdings
      .filter((h) => Number(h.value) > 0)
      .map((h) => ({
        id: h.id,
        name: h.name,
        value: h.value,
        rule: h.zakatRule,
        amount: h.zakatAmount,
        href: `/holdings/${h.id}?from=zakat` as const,
      })),
    ...(Number(account.cash) > 0
      ? [
          {
            id: account.id,
            name: `Cash, ${account.name}`,
            value: account.cash,
            rule: "full" as const,
            amount: null,
            href: null,
          },
        ]
      : []),
  ]);
  const estimate = estimateZakat(items, nisab ?? "0");
  const hasOldPrices = portfolio.accounts.some((a) =>
    a.holdings.some((h) => h.isOld && !h.isAutomatic && Number(h.value) > 0),
  );

  return (
    <>
      <div>
        <h1 className="text-xl font-semibold">Zakat estimate</h1>
        <p className="text-muted-foreground">
          An estimate only. Confirm it with your state&apos;s zakat authority
          before you pay.
        </p>
      </div>

      {settings && nisab && (
        <Card
          role="region"
          aria-label="Result"
          className="text-base sm:[--card-spacing:--spacing(6)]"
        >
          <CardContent>
            <h2 className="text-sm text-muted-foreground">Estimated zakat</h2>
            <p className="mt-1 text-4xl font-semibold tracking-tight sm:text-5xl">
              {rm(estimate.zakat)}
            </p>
            <p className="mt-3">
              {estimate.reached
                ? "The wealth you counted has reached nisab."
                : "The wealth you counted is below nisab, so no zakat is due on it."}
            </p>
            {settings.yearStart && (
              <DueDate yearStart={settings.yearStart} today={today} />
            )}
            {estimate.undecided > 0 && (
              <p className="mt-3 font-medium">
                {estimate.undecided === 1
                  ? "1 holding is not decided yet and is left out."
                  : `${estimate.undecided} holdings are not decided yet and are left out.`}{" "}
                Choose below how to count{" "}
                {estimate.undecided === 1 ? "it" : "them"}.
              </p>
            )}
            {hasOldPrices && (
              <p className="mt-3 font-medium">
                Some prices are over 30 days old.{" "}
                <Link href="/holdings/values" className="underline">
                  Update values
                </Link>
              </p>
            )}
          </CardContent>
        </Card>
      )}

      <section aria-labelledby="working" className="flex flex-col gap-3">
        <h2 id="working" className="text-lg font-semibold">
          How it is worked out
        </h2>
        <Card>
          <CardContent className="text-base">
            <ul className="divide-y">
              {estimate.lines.map((line) => (
                <li
                  key={line.id}
                  className="flex items-start justify-between gap-4 py-3 first:pt-0"
                >
                  <div className="min-w-0">
                    <p className="font-medium break-words">{line.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {line.rule === "full"
                        ? "Counted in full."
                        : `Worth ${rm(line.value)}. ${ZAKAT_RULE_LABELS[line.rule]}.`}
                    </p>
                    {line.href && (
                      <Link
                        href={line.href}
                        aria-label={`Change how ${line.name} is counted`}
                        className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4"
                      >
                        {line.rule === "undecided" ? "Choose" : "Change"}
                      </Link>
                    )}
                  </div>
                  <p className="shrink-0">{rm(line.counted)}</p>
                </li>
              ))}
            </ul>
            <dl className="flex flex-col gap-2 border-t pt-4">
              <Sum name="Total counted" value={rm(estimate.total)} strong />
              {settings && nisab && (
                <>
                  <Sum
                    name={
                      settings.nisabSource !== "official"
                        ? `Nisab: ${NISAB_GRAMS} g × ${rm(settings.nisabValue)}, ${formatDate(settings.nisabDate)}`
                        : `Official nisab, ${formatDate(settings.nisabDate)}`
                    }
                    value={rm(nisab)}
                  />
                  <Sum
                    name={
                      estimate.reached
                        ? `${rm(estimate.total)} × 2.5%`
                        : "Below nisab"
                    }
                    value={rm(estimate.zakat)}
                    strong
                  />
                </>
              )}
            </dl>
          </CardContent>
        </Card>
        <p className="text-sm text-muted-foreground">
          MT4 accounts are not counted. Ask your zakat authority about them.
        </p>
      </section>

      <section aria-labelledby="settings" className="flex flex-col gap-3">
        <div>
          <h2 id="settings" className="text-lg font-semibold">
            Nisab and your zakat year
          </h2>
          {!settings ? (
            <p className="text-muted-foreground">
              Enter these to see your estimate.
            </p>
          ) : (
            daysBetween(settings.nisabDate, today) > OLD_NISAB_DAYS && (
              <p className="font-medium">
                {settings.nisabSource === "auto"
                  ? "Bank Negara's price has not updated for over 30 days."
                  : "This nisab figure is over 30 days old. Check it again."}
              </p>
            )
          )}
        </div>
        <SettingsForm
          today={today}
          initial={{
            nisabSource: settings?.nisabSource ?? "official",
            // An automatic figure is not something the user typed.
            nisabValue:
              settings && settings.nisabSource !== "auto"
                ? settings.nisabValue
                : "",
            nisabDate:
              settings && settings.nisabSource !== "auto"
                ? settings.nisabDate
                : today,
            yearStart: settings?.yearStart ?? "",
          }}
        />
      </section>
    </>
  );
}

function DueDate({ yearStart, today }: { yearStart: string; today: string }) {
  const due = zakatDueDate(yearStart);
  return (
    <p className="mt-3">
      Your zakat year {due > today ? "ends" : "ended"} about{" "}
      <span className="font-medium">{formatDate(due)}</span>, 354 days after it
      started. Zakat is due only if your wealth stayed at or above nisab for the
      whole year, which Aurum cannot check.
    </p>
  );
}

function Sum({
  name,
  value,
  strong = false,
}: {
  name: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div
      className={`flex justify-between gap-4 ${strong ? "font-medium" : "text-muted-foreground"}`}
    >
      <dt>{name}</dt>
      <dd className="shrink-0">{value}</dd>
    </div>
  );
}
