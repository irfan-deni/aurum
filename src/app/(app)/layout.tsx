import { LogOut } from "lucide-react";
import Link from "next/link";
import { signOut } from "@/app/auth/actions";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { MainNav } from "./_components/main-nav";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="lg:grid lg:grid-cols-[14rem_minmax(0,1fr)]">
      {/* A top row on small screens, the left sidebar on computers. */}
      <header className="flex items-center justify-between px-4 pt-4 sm:px-6 lg:sticky lg:top-0 lg:h-dvh lg:flex-col lg:items-stretch lg:justify-start lg:gap-6 lg:overflow-y-auto lg:border-r lg:bg-card lg:px-3 lg:py-6">
        <Link
          href="/"
          className="flex min-h-11 items-center rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring lg:px-3"
        >
          <Logo />
        </Link>
        <MainNav />
        <form action={signOut} className="lg:mt-auto">
          <Button
            type="submit"
            variant="ghost"
            className="-mr-4 lg:mr-0 lg:w-full lg:justify-start lg:gap-3 lg:px-3"
          >
            <LogOut aria-hidden className="hidden size-5 lg:block" />
            Sign out
          </Button>
        </form>
      </header>
      {/* The bottom padding keeps the last button clear of the bottom bar. */}
      <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pt-4 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 lg:py-8">
        {children}
      </main>
    </div>
  );
}
