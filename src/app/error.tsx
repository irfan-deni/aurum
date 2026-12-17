"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "./_components/empty-state";

export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
      <p className="text-lg font-semibold tracking-tight text-gold">Aurum</p>
      <div className="mt-6">
        <EmptyState
          title="The page could not be loaded"
          text="This site only displays information. Your trades in MT4 are not affected."
        >
          <Button variant="outline" onClick={() => retry()}>
            Try again
          </Button>
        </EmptyState>
      </div>
    </main>
  );
}
