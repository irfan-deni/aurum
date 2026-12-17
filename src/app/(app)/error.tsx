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
    <EmptyState
      title="The page could not be loaded"
      text="This site only displays information. Your trades in MT4 are not affected."
    >
      <Button variant="outline" onClick={() => retry()}>
        Try again
      </Button>
    </EmptyState>
  );
}
