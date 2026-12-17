"use client";

import {
  CandlestickChart,
  HandCoins,
  LayoutDashboard,
  NotebookPen,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const PAGES = [
  { href: "/", label: "Overview", Icon: LayoutDashboard },
  { href: "/journal", label: "Journal", Icon: NotebookPen },
  { href: "/holdings", label: "Holdings", Icon: Wallet },
  { href: "/zakat", label: "Zakat", Icon: HandCoins },
  { href: "/mt4", label: "MT4", Icon: CandlestickChart },
] as const;

// A bar along the bottom on phones and tablets, a list in the sidebar on
// computers.
export function MainNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-card pb-[env(safe-area-inset-bottom)] lg:static lg:border-0 lg:bg-transparent lg:pb-0"
    >
      <ul className="mx-auto grid max-w-xl grid-cols-5 lg:grid-cols-1 lg:gap-1">
        {PAGES.map(({ href, label, Icon }) => {
          const current =
            href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className="flex h-16 flex-col items-center justify-center gap-1 rounded-lg text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset aria-[current]:text-foreground lg:h-11 lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-sm lg:hover:bg-muted lg:aria-[current]:bg-secondary"
              >
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full lg:size-5 ${current ? "bg-secondary lg:bg-transparent" : ""}`}
                >
                  <Icon aria-hidden className="size-5" />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
