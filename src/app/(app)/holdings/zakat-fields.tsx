"use client";

import { Field } from "@/components/form";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import {
  ZAKAT_NOTES,
  ZAKAT_RULE_LABELS,
  type Category,
  type ZakatRule,
} from "@/lib/wealth/options";

const RULES = Object.keys(ZAKAT_RULE_LABELS) as ZakatRule[];

export function ZakatFields({
  category,
  rule,
  onRuleChange,
  amount,
  errors,
}: {
  category: Category | "";
  rule: ZakatRule;
  onRuleChange: (rule: ZakatRule) => void;
  amount?: string;
  errors: Record<string, string>;
}) {
  return (
    <>
      <Field
        name="zakatRule"
        label="Zakat"
        hint={category ? ZAKAT_NOTES[category] : undefined}
        error={errors.zakatRule}
      >
        {(control) => (
          <NativeSelect
            {...control}
            value={rule}
            onChange={(e) => onRuleChange(e.target.value as ZakatRule)}
          >
            {RULES.map((value) => (
              <NativeSelectOption key={value} value={value}>
                {ZAKAT_RULE_LABELS[value]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}
      </Field>
      {rule === "amount" && (
        <Field
          name="zakatAmount"
          label="Amount to count (RM)"
          error={errors.zakatAmount}
        >
          {(control) => (
            <Input
              {...control}
              inputMode="decimal"
              autoComplete="off"
              defaultValue={amount}
            />
          )}
        </Field>
      )}
    </>
  );
}
