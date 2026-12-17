"use client";

import { useState } from "react";
import { Field, Form, type FormAction } from "@/components/form";
import { Input } from "@/components/ui/input";
import type { Category, ZakatRule } from "@/lib/wealth/options";
import { PriceField, priceSourcesFor } from "../price-field";
import { ZakatFields } from "../zakat-fields";

export function EditHoldingForm({
  action,
  holding,
  priceSources,
}: {
  action: FormAction;
  holding: {
    name: string;
    category: Category;
    zakatRule: ZakatRule;
    zakatAmount: string | null;
    priceSource: string | null;
  };
  priceSources: string[];
}) {
  const [priceSource, setPriceSource] = useState(holding.priceSource ?? "");
  const [rule, setRule] = useState(holding.zakatRule);
  return (
    <Form action={action} submitLabel="Save">
      {(errors) => (
        <>
          <Field name="name" label="Name" error={errors.name}>
            {(control) => (
              <Input
                {...control}
                maxLength={80}
                autoComplete="off"
                defaultValue={holding.name}
              />
            )}
          </Field>
          <PriceField
            options={priceSourcesFor(holding.category, priceSources)}
            value={priceSource}
            onChange={setPriceSource}
            error={errors.priceSource}
          />
          <ZakatFields
            category={holding.category}
            rule={rule}
            onRuleChange={setRule}
            amount={holding.zakatAmount ?? undefined}
            errors={errors}
          />
        </>
      )}
    </Form>
  );
}
