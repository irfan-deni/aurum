"use client";

import Link from "next/link";
import { useState } from "react";
import { Field, Form, RadioGroup, type FormAction } from "@/components/form";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOptGroup,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import {
  TRANSACTION_LABELS,
  TRANSACTION_TYPES,
  type Tracking,
  type TransactionType,
} from "@/lib/wealth/options";

export type EntryPlatform = {
  id: string;
  name: string;
  hasCash: boolean;
  holdings: {
    id: string;
    name: string;
    tracking: Tracking;
    unitLabel: string | null;
  }[];
};

export type EntryValues = {
  type: TransactionType;
  accountId: string;
  holdingId: string;
  date: string;
  quantity: string;
  amount: string;
  fee: string;
  external?: boolean; // undefined: suggest one from the platform's cash
  notes: string;
};

const AMOUNT_HINTS: Record<TransactionType, string> = {
  buy: "The price paid, before the fee.",
  sell: "The price received, before the fee.",
  deposit:
    "Money you moved into this platform. Also use it for the cash you already have.",
  withdrawal: "Money you moved out of this platform.",
  income:
    "Dividend or hibah paid to you in cash. If it stays inside a fund, update the fund's value instead.",
};

export function EntryForm({
  action,
  submitLabel,
  platforms,
  initial,
  today,
}: {
  action: FormAction;
  submitLabel: string;
  platforms: EntryPlatform[];
  initial: EntryValues;
  today: string;
}) {
  const [type, setType] = useState(initial.type);
  const [holdingId, setHoldingId] = useState(initial.holdingId);
  const [external, setExternal] = useState(initial.external);

  const isTrade = type === "buy" || type === "sell";
  const platform = platforms.find((p) =>
    p.holdings.some((h) => h.id === holdingId),
  );
  const holding = platform?.holdings.find((h) => h.id === holdingId);
  const isExternal = external ?? (type === "buy" && !platform?.hasCash);

  return (
    <Form action={action} submitLabel={submitLabel}>
      {(errors) => (
        <>
          <Field name="type" label="What happened?" error={errors.type}>
            {(control) => (
              <NativeSelect
                {...control}
                value={type}
                onChange={(e) => setType(e.target.value as TransactionType)}
              >
                {TRANSACTION_TYPES.map((value) => (
                  <NativeSelectOption key={value} value={value}>
                    {TRANSACTION_LABELS[value]}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Field>

          {isTrade ? (
            <Field
              name="holdingId"
              label="Holding"
              error={errors.holdingId}
              hint={
                <>
                  Not listed?{" "}
                  <Link href="/holdings/new" className="underline">
                    Add a holding
                  </Link>
                </>
              }
            >
              {(control) => (
                <NativeSelect
                  {...control}
                  value={holdingId}
                  onChange={(e) => setHoldingId(e.target.value)}
                >
                  <NativeSelectOption value="" disabled>
                    Choose
                  </NativeSelectOption>
                  {platforms
                    .filter((p) => p.holdings.length > 0)
                    .map((p) => (
                      <NativeSelectOptGroup key={p.id} label={p.name}>
                        {p.holdings.map((h) => (
                          <NativeSelectOption key={h.id} value={h.id}>
                            {h.name}
                          </NativeSelectOption>
                        ))}
                      </NativeSelectOptGroup>
                    ))}
                </NativeSelect>
              )}
            </Field>
          ) : (
            <Field name="accountId" label="Platform" error={errors.accountId}>
              {(control) => (
                <NativeSelect {...control} defaultValue={initial.accountId}>
                  <NativeSelectOption value="" disabled>
                    Choose
                  </NativeSelectOption>
                  {platforms.map((p) => (
                    <NativeSelectOption key={p.id} value={p.id}>
                      {p.name}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              )}
            </Field>
          )}

          <Field name="date" label="Date" error={errors.date}>
            {(control) => (
              <Input
                {...control}
                type="date"
                max={today}
                defaultValue={initial.date}
              />
            )}
          </Field>

          {isTrade && holding?.tracking === "units" && (
            <Field
              name="quantity"
              label={`Quantity${holding.unitLabel ? ` (${holding.unitLabel})` : ""}`}
              error={errors.quantity}
            >
              {(control) => (
                <Input
                  {...control}
                  inputMode="decimal"
                  autoComplete="off"
                  defaultValue={initial.quantity}
                />
              )}
            </Field>
          )}

          <Field
            name="amount"
            label="Amount (RM)"
            hint={AMOUNT_HINTS[type]}
            error={errors.amount}
          >
            {(control) => (
              <Input
                {...control}
                inputMode="decimal"
                autoComplete="off"
                defaultValue={initial.amount}
              />
            )}
          </Field>
          <Field name="fee" label="Fee (RM, optional)" error={errors.fee}>
            {(control) => (
              <Input
                {...control}
                inputMode="decimal"
                autoComplete="off"
                defaultValue={initial.fee}
              />
            )}
          </Field>

          {isTrade && (
            <RadioGroup
              name="external"
              legend={type === "buy" ? "Paid with" : "Where did the money go?"}
              value={isExternal ? "yes" : "no"}
              onChange={(value) => setExternal(value === "yes")}
              options={
                type === "buy"
                  ? [
                      { value: "no", label: "Cash in this platform" },
                      { value: "yes", label: "New money" },
                    ]
                  : [
                      { value: "no", label: "Stayed as cash in this platform" },
                      { value: "yes", label: "Taken out" },
                    ]
              }
              hint={
                type === "buy"
                  ? "Choose new money if you paid from outside, or already owned this before using Aurum."
                  : undefined
              }
            />
          )}

          <Field
            name="notes"
            label="Reason or notes (optional)"
            error={errors.notes}
          >
            {(control) => (
              <Textarea
                {...control}
                maxLength={1000}
                defaultValue={initial.notes}
              />
            )}
          </Field>
        </>
      )}
    </Form>
  );
}
