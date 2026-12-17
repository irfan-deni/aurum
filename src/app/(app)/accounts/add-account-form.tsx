"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addAccount } from "./actions";

const FIELDS = [
  { name: "label", label: "Name", hint: "Anything you will recognise." },
  { name: "broker", label: "Broker" },
  {
    name: "login",
    label: "MT4 account number",
    inputMode: "numeric",
  },
  {
    name: "server",
    label: "MT4 server",
    hint: "Exactly as shown when logging in to MT4.",
  },
  { name: "currency", label: "Currency", initial: "USD" },
] as const;

export function AddAccountForm() {
  const [state, action, pending] = useActionState(addAccount, {});
  const { errors = {}, values = {} } = state;

  return (
    <Card>
      <CardContent>
        <form action={action} className="flex flex-col gap-5">
          <div>
            <h2 className="text-base font-semibold">Add an account</h2>
            <p className="text-muted-foreground">
              Aurum never asks for your MT4 password.
            </p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            {FIELDS.map((field) => {
              const { name, label } = field;
              const hint = "hint" in field ? field.hint : undefined;
              const initial = "initial" in field ? field.initial : undefined;
              const note = errors[name] ?? hint;
              return (
                <div key={name} className="flex flex-col gap-2">
                  <Label htmlFor={name}>{label}</Label>
                  <Input
                    id={name}
                    name={name}
                    defaultValue={values[name] ?? initial}
                    inputMode={
                      "inputMode" in field ? field.inputMode : undefined
                    }
                    autoComplete="off"
                    aria-invalid={errors[name] ? true : undefined}
                    aria-describedby={note ? `${name}-note` : undefined}
                    required
                  />
                  {note && (
                    <p
                      id={`${name}-note`}
                      className={
                        errors[name]
                          ? "text-destructive"
                          : "text-muted-foreground"
                      }
                    >
                      {note}
                    </p>
                  )}
                </div>
              );
            })}
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 font-medium">Type</legend>
              <div className="flex gap-6">
                {(["demo", "live"] as const).map((mode) => (
                  <label
                    key={mode}
                    className="flex min-h-11 items-center gap-2"
                  >
                    <input
                      type="radio"
                      name="mode"
                      value={mode}
                      defaultChecked={values.mode === mode}
                      className="size-4 accent-foreground"
                      required
                    />
                    {mode === "demo" ? "Demo" : "Live"}
                  </label>
                ))}
              </div>
              {errors.mode && <p className="text-destructive">{errors.mode}</p>}
            </fieldset>
          </div>
          {errors.form && (
            <p role="alert" className="text-destructive">
              {errors.form}
            </p>
          )}
          {state.added && (
            <p role="status">
              {state.added} was added. Create its token above.
            </p>
          )}
          <Button type="submit" disabled={pending} className="self-start">
            {pending ? "Adding…" : "Add account"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
