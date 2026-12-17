"use client";

import { useEffect } from "react";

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
      <section className="mt-6 rounded-xl border border-line bg-surface px-6 py-16 text-center">
        <h1 className="text-lg font-semibold">
          The account could not be loaded
        </h1>
        <p className="mt-2 text-muted">
          This page only displays information. Your trades in MT4 are not
          affected.
        </p>
        <button
          type="button"
          onClick={() => retry()}
          className="mt-6 min-h-11 cursor-pointer rounded-lg border border-gold px-5 text-sm font-medium text-gold"
        >
          Try again
        </button>
      </section>
    </main>
  );
}
