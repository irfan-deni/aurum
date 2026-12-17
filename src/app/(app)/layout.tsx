import Link from "next/link";
import { signOut } from "@/app/auth/actions";
import { Button, buttonVariants } from "@/components/ui/button";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-4 sm:px-6 sm:py-8">
      <header className="flex items-center justify-between gap-2">
        <Link
          href="/"
          className="flex min-h-11 items-center text-lg font-semibold tracking-tight text-gold"
        >
          Aurum
        </Link>
        <nav aria-label="Main" className="flex items-center">
          <Link
            href="/accounts"
            className={buttonVariants({ variant: "ghost" })}
          >
            Accounts
          </Link>
          <form action={signOut}>
            <Button type="submit" variant="ghost">
              Sign out
            </Button>
          </form>
        </nav>
      </header>
      <main className="flex flex-col gap-6">{children}</main>
    </div>
  );
}
