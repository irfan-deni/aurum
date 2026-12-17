"use client";

import { Field, Form } from "@/components/form";
import { Input } from "@/components/ui/input";
import { updateValues } from "../actions";

export function ValuesForm({
  platforms,
  today,
}: {
  platforms: {
    id: string;
    name: string;
    holdings: { id: string; label: string; hint?: string }[];
  }[];
  today: string;
}) {
  return (
    <Form action={updateValues} submitLabel="Save values">
      {(errors) => (
        <>
          <Field name="date" label="Date" error={errors.date}>
            {(control) => (
              <Input
                {...control}
                type="date"
                max={today}
                defaultValue={today}
              />
            )}
          </Field>
          {platforms.map((platform) => (
            <fieldset key={platform.id} className="flex flex-col gap-4">
              <legend className="mb-3 text-base font-semibold">
                {platform.name}
              </legend>
              {platform.holdings.map(({ id, label, hint }) => (
                <Field
                  key={id}
                  name={id}
                  label={label}
                  hint={hint}
                  error={errors[id]}
                >
                  {(control) => (
                    <Input
                      {...control}
                      inputMode="decimal"
                      autoComplete="off"
                    />
                  )}
                </Field>
              ))}
            </fieldset>
          ))}
        </>
      )}
    </Form>
  );
}
