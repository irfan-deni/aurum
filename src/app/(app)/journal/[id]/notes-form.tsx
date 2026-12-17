"use client";

import { Field, Form, type FormAction } from "@/components/form";
import { Textarea } from "@/components/ui/textarea";

export function NotesForm({
  action,
  notes,
}: {
  action: FormAction;
  notes: string;
}) {
  return (
    <Form action={action} submitLabel="Save notes">
      {(errors) => (
        <Field name="notes" label="Reason or notes" error={errors.notes}>
          {(control) => (
            <Textarea {...control} maxLength={1000} defaultValue={notes} />
          )}
        </Field>
      )}
    </Form>
  );
}
