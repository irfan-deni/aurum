"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  type ReactNode,
  type SubmitEvent,
} from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import type { FormState } from "@/lib/wealth/input";

export type FormAction = (
  previous: FormState,
  formData: FormData,
) => Promise<FormState>;
type Errors = Record<string, string>;

export function Form({
  action,
  submitLabel,
  children,
}: {
  action: FormAction;
  submitLabel: string;
  children: (errors: Errors) => ReactNode;
}) {
  const [state, dispatch, pending] = useActionState(action, {});
  const errors = state.errors ?? {};
  const form = useRef<HTMLFormElement>(null);

  // Take the person to the first field that needs fixing.
  useEffect(() => {
    form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [state]);

  // React clears a form after its action runs, which would lose what was typed
  // when there is a mistake to fix. Submitting by hand keeps it.
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  }

  return (
    <Card className="sm:[--card-spacing:--spacing(6)]">
      <CardContent>
        <form
          ref={form}
          action={dispatch}
          onSubmit={submit}
          noValidate
          className="flex max-w-xl flex-col gap-5"
        >
          {children(errors)}
          {errors.form && (
            <p role="alert" className="text-destructive">
              {errors.form}
            </p>
          )}
          <Button type="submit" disabled={pending} className="self-start">
            {pending ? "Saving…" : submitLabel}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

// A label, a control and its hint or error. The control receives the ids that
// connect the three for screen readers.
export function Field({
  name,
  label,
  hint,
  error,
  children,
}: {
  name: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  children: (control: {
    id: string;
    name: string;
    "aria-invalid"?: true;
    "aria-describedby"?: string;
  }) => ReactNode;
}) {
  const note = error ?? hint;
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={name}>{label}</Label>
      {children({
        id: name,
        name,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": note ? `${name}-note` : undefined,
      })}
      {note && (
        <p
          id={`${name}-note`}
          className={error ? "text-destructive" : "text-muted-foreground"}
        >
          {note}
        </p>
      )}
    </div>
  );
}

export function RadioGroup<Value extends string>({
  name,
  legend,
  options,
  value,
  onChange,
  hint,
}: {
  name: string;
  legend: string;
  options: readonly { value: Value; label: string }[];
  value: Value;
  onChange: (value: Value) => void;
  hint?: ReactNode;
}) {
  return (
    <fieldset>
      <legend className="font-medium">{legend}</legend>
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:gap-x-6">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex min-h-11 items-center gap-2"
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="size-4 shrink-0 accent-foreground"
            />
            {option.label}
          </label>
        ))}
      </div>
      {hint && <p className="text-muted-foreground">{hint}</p>}
    </fieldset>
  );
}
