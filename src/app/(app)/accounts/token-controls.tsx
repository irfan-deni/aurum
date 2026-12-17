"use client";

import { useState, useTransition } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { createEaToken, revokeEaToken } from "./actions";

export function TokenControls({
  accountId,
  hasToken,
}: {
  accountId: string;
  hasToken: boolean;
}) {
  const [token, setToken] = useState<string>();
  const [message, setMessage] = useState<string>();
  const [pending, startTransition] = useTransition();

  const run = (work: () => Promise<void>) =>
    startTransition(async () => {
      setMessage(undefined);
      try {
        await work();
      } catch {
        setMessage("That did not work. Try again.");
      }
    });
  const create = () =>
    run(async () => setToken(await createEaToken(accountId)));
  const revoke = () =>
    run(async () => {
      await revokeEaToken(accountId);
      setToken(undefined);
    });

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setMessage("Copied.");
    } catch {
      setMessage("Copying was blocked. Select the token and copy it.");
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {token && (
        <div className="flex flex-col gap-3 rounded-lg bg-muted p-4">
          <p className="font-medium">
            Copy this token now. It will not be shown again.
          </p>
          <code className="font-mono break-all select-all">{token}</code>
          <div className="flex gap-2">
            <Button onClick={() => copy(token)}>Copy token</Button>
            <Button variant="outline" onClick={() => setToken(undefined)}>
              Done
            </Button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {hasToken ? (
          <>
            <ConfirmButton
              label="Replace token"
              title="Replace this token?"
              text="MT4 stops sending data until you enter the new token there. Your trades are not affected."
              disabled={pending}
              onConfirm={create}
            />
            <ConfirmButton
              label="Revoke token"
              title="Revoke this token?"
              text="MT4 stops sending data for this account. Your trades and the history already saved are not affected."
              disabled={pending}
              onConfirm={revoke}
            />
          </>
        ) : (
          <Button onClick={create} disabled={pending}>
            {pending ? "Creating…" : "Create token"}
          </Button>
        )}
      </div>
      <p role="status" className="empty:hidden">
        {message}
      </p>
    </div>
  );
}

function ConfirmButton({
  label,
  title,
  text,
  disabled,
  onConfirm,
}: {
  label: string;
  title: string;
  text: string;
  disabled: boolean;
  onConfirm: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger
        render={<Button variant="outline" disabled={disabled} />}
      >
        {label}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{text}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              setOpen(false);
              onConfirm();
            }}
          >
            {label}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
