"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { syncNow } from "./actions";

export function SyncButton() {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      className="self-start"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await syncNow();
        })
      }
    >
      {pending ? "Syncing…" : "Sync now"}
    </Button>
  );
}
