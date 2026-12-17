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
import { PriceField, priceSourcesFor } from "../price-field";
import { ZakatFields } from "../zakat-fields";

export function HoldingForm({
  platforms,
  initialPlatform,
  priceSources,
}: {
  platforms: { id: string; name: string }[];
  initialPlatform: string;
  priceSources: string[];
}) {
  const [category, setCategory] = useState<Category | "">("");
  const [tracking, setTracking] = useState<Tracking>("units");
  const [rule, setRule] = useState<ZakatRule>("undecided");

  const [priceSource, setPriceSource] = useState("");
  const priceOptions = priceSourcesFor(category, priceSources);

  function chooseCategory(next: Category) {
    setPriceSource("");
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
                ? "Best for gold, coins and shares. Some prices can update by themselves."
                : "Best for Wahed and ASB. You enter the total the app shows."
            }
          />
          {tracking === "units" && (
            <PriceField
              options={priceOptions}
              value={priceSource}
              onChange={setPriceSource}
              error={errors.priceSource}
            />
          )}
          {tracking === "units" && !priceSource && (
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
          {/* Hidden inputs keep the form complete when a field is absent. An
              automatic price sets its own unit. */}
          {(tracking === "value" || priceSource) && (
            <input type="hidden" name="unitLabel" value="" />
          )}
          {tracking === "value" && (
            <input type="hidden" name="priceSource" value="" />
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
