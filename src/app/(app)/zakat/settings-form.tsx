"use client";

import { useState } from "react";
import { Field, Form, RadioGroup } from "@/components/form";
import { Input } from "@/components/ui/input";
import type { NisabSource } from "@/lib/wealth/zakat";
import { saveSettings } from "./actions";

export function SettingsForm({
  initial,
  today,
}: {
  initial: {
    nisabSource: NisabSource;
    nisabValue: string;
    nisabDate: string;
    yearStart: string;
  };
  today: string;
}) {
  const [source, setSource] = useState(initial.nisabSource);
  return (
    <Form action={saveSettings} submitLabel="Save">
      {(errors) => (
        <>
          <RadioGroup
            name="nisabSource"
            legend="Set nisab from"
            value={source}
            onChange={setSource}
            options={[
              { value: "official", label: "My zakat authority's figure" },
              { value: "gold", label: "A gold price I type" },
              { value: "auto", label: "Bank Negara's gold price" },
            ]}
            hint={
              source === "auto"
                ? "85 grams at Bank Negara's buying price, updated automatically. Your zakat authority's own figure may differ."
                : undefined
            }
          />
          {source !== "auto" && (
            <>
              {/* The key empties the box on a switch: the two figures differ a lot. */}
              <Field
                key={source}
                name="nisabValue"
                label={
                  source === "gold"
                    ? "Gold price for 1 gram (RM)"
                    : "Official nisab (RM)"
                }
                hint={
                  source === "gold"
                    ? "Use the 999 gold price. Nisab is 85 grams."
                    : "Published by your state's authority, such as PPZ-MAIWP or Lembaga Zakat Selangor."
                }
                error={errors.nisabValue}
              >
                {(control) => (
                  <Input
                    {...control}
                    inputMode="decimal"
                    autoComplete="off"
                    defaultValue={
                      source === initial.nisabSource ? initial.nisabValue : ""
                    }
                  />
                )}
              </Field>
              <Field
                name="nisabDate"
                label="Date of this figure"
                error={errors.nisabDate}
              >
                {(control) => (
                  <Input
                    {...control}
                    type="date"
                    max={today}
                    defaultValue={initial.nisabDate}
                  />
                )}
              </Field>
            </>
          )}
          <Field
            name="yearStart"
            label="Start of your zakat year (optional)"
            hint="The day your wealth first reached nisab, or the day after you last paid."
            error={errors.yearStart}
          >
            {(control) => (
              <Input
                {...control}
                type="date"
                max={today}
                defaultValue={initial.yearStart}
              />
            )}
          </Field>
        </>
      )}
    </Form>
  );
}
