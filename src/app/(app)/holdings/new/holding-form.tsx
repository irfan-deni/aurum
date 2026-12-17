"use client";

import { useState } from "react";
import { Field, Form, RadioGroup } from "@/components/form";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  DEFAULT_ZAKAT_RULE,
  suggestsUnits,
  type Category,
  type Tracking,
  type ZakatRule,
} from "@/lib/wealth/options";
import { addHolding } from "../actions";
import { ZakatFields } from "../zakat-fields";

export function HoldingForm({
  platforms,
  initialPlatform,
}: {
  platforms: { id: string; name: string }[];
  initialPlatform: string;
}) {
  const [category, setCategory] = useState<Category | "">("");
  const [tracking, setTracking] = useState<Tracking>("units");
  const [rule, setRule] = useState<ZakatRule>("undecided");

  function chooseCategory(next: Category) {
    setCategory(next);
    setTracking(suggestsUnits(next) ? "units" : "value");
    setRule(DEFAULT_ZAKAT_RULE[next]);
  }

  return (
    <Form action={addHolding} submitLabel="Add holding">
      {(errors) => (
        <>
          <Field name="accountId" label="Platform" error={errors.accountId}>
            {(control) => (
              <NativeSelect {...control} defaultValue={initialPlatform}>
                {platforms.map(({ id, name }) => (
                  <NativeSelectOption key={id} value={id}>
                    {name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field name="category" label="Type" error={errors.category}>
            {(control) => (
              <NativeSelect
                {...control}
                value={category}
                onChange={(e) => chooseCategory(e.target.value as Category)}
              >
                <NativeSelectOption value="" disabled>
                  Choose
                </NativeSelectOption>
                {CATEGORIES.map((value) => (
                  <NativeSelectOption key={value} value={value}>
                    {CATEGORY_LABELS[value]}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field
            name="name"
            label="Name"
            hint="Such as Bitcoin, MIGA-i gold or ASB."
            error={errors.name}
          >
            {(control) => (
              <Input {...control} maxLength={80} autoComplete="off" />
            )}
          </Field>
          <RadioGroup
            name="tracking"
            legend="How will you update it?"
            value={tracking}
            onChange={setTracking}
            options={[
              { value: "units", label: "Quantity and price" },
              { value: "value", label: "Total value" },
            ]}
            hint={
              tracking === "units"
                ? "Best for gold, coins and shares. You enter the price of one unit in RM."
                : "Best for Wahed and ASB. You enter the total the app shows."
            }
          />
          {tracking === "units" && (
            <Field
              name="unitLabel"
              label="Unit (optional)"
              hint="Such as g, BTC or shares."
              error={errors.unitLabel}
            >
              {(control) => (
                <Input {...control} maxLength={12} autoComplete="off" />
              )}
            </Field>
          )}
          {/* A hidden input keeps the form complete when the field is absent. */}
          {tracking === "value" && (
            <input type="hidden" name="unitLabel" value="" />
          )}
          <ZakatFields
            category={category}
            rule={rule}
            onRuleChange={setRule}
            errors={errors}
          />
        </>
      )}
    </Form>
  );
}
