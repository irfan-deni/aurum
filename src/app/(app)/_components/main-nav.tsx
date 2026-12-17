"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const PAGES = [
  ["/", "Overview"],
  ["/journal", "Journal"],
  ["/holdings", "Holdings"],
  ["/zakat", "Zakat"],
  ["/mt4", "MT4"],
] as const;

export function MainNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="order-last flex w-full justify-between border-b sm:order-none sm:mr-auto sm:w-auto sm:gap-6 sm:border-0"
    >
      {PAGES.map(([href, label]) => {
        const current =
          href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? "page" : undefined}
            className="-mb-px flex min-h-11 min-w-11 items-center justify-center border-b-2 border-transparent text-sm font-medium text-muted-foreground hover:text-foreground aria-[current]:border-foreground aria-[current]:text-foreground"
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
