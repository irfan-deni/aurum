"use client";

import { startTransition, useActionState, type SubmitEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { settle } from "./actions";

// One short form per unclear transaction.
export function CheckForm({
  reference,
  label,
  hint,
}: {
  reference: string;
  label: string;
  hint: string;
}) {
  const [state, dispatch, pending] = useActionState(settle, {});
  const error = state.errors?.value ?? state.errors?.reference;
  const id = `value-${reference}`;

  // Submitting by hand keeps what was typed when there is a mistake.
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  }

  return (
    <form
      action={dispatch}
      onSubmit={submit}
      noValidate
      className="mt-3 flex flex-col gap-2"
    >
      <input type="hidden" name="reference" value={reference} />
      <Label htmlFor={id}>{label}</Label>
      <div className="flex max-w-sm gap-2">
        <Input
          id={id}
          name="value"
          inputMode="decimal"
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-note`}
        />
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
      <p
        id={`${id}-note`}
        className={error ? "text-destructive" : "text-muted-foreground"}
      >
        {error ?? hint}
      </p>
    </form>
  );
}
