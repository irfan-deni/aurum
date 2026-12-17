"use client";

import { useEffect, useRef, useTransition } from "react";
import { syncIfDue } from "../holdings/luno/actions";

const MAX_ROUNDS = 20;

// Starts a sync after the page has opened, so the page itself is not delayed.
export function LunoAutoSync({ isDue }: { isDue: boolean }) {
  const [pending, startTransition] = useTransition();
  const started = useRef(false);
  useEffect(() => {
    if (!isDue) started.current = false;
    if (!isDue || pending || started.current) return;
    started.current = true;
    startTransition(async () => {
      // A long history arrives in several rounds.
      for (let round = 0; round < MAX_ROUNDS && (await syncIfDue()); round++);
    });
  }, [isDue, pending]);
  return (
    <p role="status" className="text-sm text-muted-foreground empty:hidden">
      {pending && "Updating from Luno…"}
    </p>
  );
}
