"use client";

import { Field, Form } from "@/components/form";
import { Input } from "@/components/ui/input";
import { connect } from "./actions";

export function ConnectForm({ submitLabel }: { submitLabel: string }) {
  return (
    <Form action={connect} submitLabel={submitLabel}>
      {(errors) => (
        <>
          <Field name="id" label="API key ID" error={errors.id}>
            {(control) => (
              <Input {...control} autoComplete="off" spellCheck={false} />
            )}
          </Field>
          <Field
            name="secret"
            label="API key secret"
            hint="Saved encrypted. Aurum never shows it again."
            error={errors.secret}
          >
            {(control) => (
              <Input
                {...control}
                type="password"
                autoComplete="new-password"
                spellCheck={false}
              />
            )}
          </Field>
          <div>
            <label className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                name="isReadOnly"
                value="yes"
                aria-invalid={errors.isReadOnly ? true : undefined}
                aria-describedby={
                  errors.isReadOnly ? "isReadOnly-note" : undefined
                }
                className="size-4 shrink-0 accent-foreground"
              />
              I chose Read-only access for this key in Luno
            </label>
            {errors.isReadOnly && (
              <p id="isReadOnly-note" className="text-destructive">
                {errors.isReadOnly}
              </p>
            )}
          </div>
        </>
      )}
    </Form>
  );
}
