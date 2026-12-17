"use client";

import { Field } from "@/components/form";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { GOLD, sourceLabel, sourceUnit } from "@/lib/prices/sources";
import type { Category } from "@/lib/wealth/options";

// The automatic prices that make sense for a type of holding.
export function priceSourcesFor(category: Category | "", sources: string[]) {
  if (category === "gold" || category === "jewellery")
    return sources.filter((s) => s === GOLD);
  if (category === "crypto") return sources.filter((s) => s !== GOLD);
  return [];
}

export function PriceField({
  options,
  value,
  onChange,
  error,
}: {
  options: string[];
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  if (options.length === 0) {
    return <input type="hidden" name="priceSource" value="" />;
  }
  return (
    <Field
      name="priceSource"
      label="Price"
      error={error}
      hint={
        value === GOLD
          ? "For 999 gold measured in grams. This is what Bank Negara pays for its own gold coins, so your platform's price will differ a little."
          : value
            ? `The price in RM that buyers on Luno offer for 1 ${sourceUnit(value)}, updated hourly.`
            : "You enter the price yourself under Update values."
      }
    >
      {(control) => (
        <NativeSelect
          {...control}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        >
          <NativeSelectOption value="">I&apos;ll type it</NativeSelectOption>
          {options.map((source) => (
            <NativeSelectOption key={source} value={source}>
              {sourceLabel(source)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      )}
    </Field>
  );
}
