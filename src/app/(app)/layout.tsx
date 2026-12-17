import Link from "next/link";
import { signOut } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { MainNav } from "./_components/main-nav";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-4 sm:px-6 sm:py-8">
      <header className="flex flex-wrap items-center justify-between gap-x-8">
        <Link
          href="/"
          className="flex min-h-11 items-center text-lg font-semibold tracking-tight text-gold"
        >
          Aurum
        </Link>
        <MainNav />
        <form action={signOut}>
          <Button type="submit" variant="ghost" className="-mr-4">
            Sign out
          </Button>
        </form>
      </header>
      <main className="flex flex-col gap-6">{children}</main>
    </div>
  );
}
