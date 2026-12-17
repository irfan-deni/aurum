"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signIn } from "../actions";

export function SignInForm({ passwordChanged }: { passwordChanged: boolean }) {
  const [state, action, pending] = useActionState(signIn, {});

  return (
    <Card>
      <CardContent>
        <form action={action} className="flex flex-col gap-5">
          <h1 className="text-xl font-semibold">Sign in</h1>
          {passwordChanged && !state.error && (
            <p role="status">Password saved. Sign in with it now.</p>
          )}
          <div className="flex flex-col gap-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              defaultValue={state.email}
              required
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </div>
          {state.error && (
            <p role="alert" className="text-destructive">
              {state.error}
            </p>
          )}
          <Button type="submit" disabled={pending}>
            {pending ? "Signing in…" : "Sign in"}
          </Button>
          <Link
            href="/auth/reset-password"
            className="py-2 text-center text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            Set or reset password
          </Link>
        </form>
      </CardContent>
    </Card>
  );
}
