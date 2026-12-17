"use client";

import { useState, useTransition } from "react";
import { ConfirmButton } from "@/components/confirm-button";
import type { FormState } from "@/lib/wealth/input";

// The action either redirects, or returns the reason it could not delete.
export function DeleteButton({
  action,
  label,
  title,
  text,
}: {
  action: () => Promise<FormState>;
  label: string;
  title: string;
  text: string;
}) {
  const [message, setMessage] = useState<string>();
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-col items-start gap-2">
      <ConfirmButton
        label={label}
        title={title}
        text={text}
        disabled={pending}
        onConfirm={() =>
          startTransition(async () => {
            const result = await action();
            setMessage(result?.errors?.form);
          })
        }
      />
      <p role="alert" className="text-sm text-destructive empty:hidden">
        {message}
      </p>
    </div>
  );
}
