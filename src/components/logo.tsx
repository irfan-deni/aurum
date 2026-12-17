import { cn } from "cn";

// A peak-shaped A above a gold bar. The same shapes are in src/app/icon.svg.
export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-lg font-semibold tracking-tight text-gold",
        className,
      )}
    >
      <svg
        viewBox="0 0 32 32"
        fill="currentColor"
        aria-hidden
        className="size-[1.4em] shrink-0"
      >
        <path d="M12.8 3h6.4L29 23h-6.6L16 9.6 9.6 23H3z" />
        <rect x="3" y="25.5" width="26" height="4" rx="1" />
      </svg>
      Aurum
    </span>
  );
}
