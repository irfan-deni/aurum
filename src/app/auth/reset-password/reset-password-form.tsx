"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requestResetCode, resetPassword, type FormState } from "../actions";

// Step 1 asks for the email, step 2 for the emailed code and a new password.
function submit(state: FormState, formData: FormData) {
  return state.codeSent
    ? resetPassword(state, formData)
    : requestResetCode(state, formData);
}

export function ResetPasswordForm() {
  const [state, action, pending] = useActionState(submit, {});

  return (
    <Card>
      <CardContent>
        <form action={action} className="flex flex-col gap-5">
          <h1 className="text-xl font-semibold">Set or reset password</h1>
          {state.codeSent ? (
            <>
              <p className="text-muted-foreground">
                If {state.email} has access, a code is on its way. Check the
                spam folder too.
              </p>
              <div className="flex flex-col gap-2">
                <Label htmlFor="otp">Code from the email</Label>
                <Input
                  key="otp"
                  id="otp"
                  name="otp"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="password">New password</Label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  minLength={10}
                  aria-describedby="password-hint"
                  required
                />
                <p id="password-hint" className="text-muted-foreground">
                  At least 10 characters.
                </p>
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-2">
              <Label htmlFor="email">Email</Label>
              <Input
                key="email"
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                required
              />
            </div>
          )}
          {state.error && (
            <p role="alert" className="text-destructive">
              {state.error}
            </p>
          )}
          <Button type="submit" disabled={pending}>
            {state.codeSent
              ? pending
                ? "Saving…"
                : "Save password"
              : pending
                ? "Sending…"
                : "Email me a code"}
          </Button>
          <Link
            href="/auth/sign-in"
            className="py-2 text-center text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            Back to sign in
          </Link>
        </form>
      </CardContent>
    </Card>
  );
}
