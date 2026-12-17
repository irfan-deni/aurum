export default function AuthLayout({ children }: LayoutProps<"/auth">) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-4 py-10">
      <p className="text-2xl font-semibold tracking-tight text-gold">Aurum</p>
      {children}
    </main>
  );
}
