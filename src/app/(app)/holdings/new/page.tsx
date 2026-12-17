import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getPortfolio } from "@/db/queries/wealth";
import { HoldingForm } from "./holding-form";

export const metadata: Metadata = { title: "Add holding | Aurum" };

export default async function NewHoldingPage({
  searchParams,
}: PageProps<"/holdings/new">) {
  const { platform } = await searchParams;
  const { accounts } = await getPortfolio();
  if (accounts.length === 0) redirect("/holdings/new-platform");
  const chosen = accounts.find((a) => a.id === platform) ?? accounts[0];
  return (
    <>
      <h1 className="text-xl font-semibold">Add a holding</h1>
      <HoldingForm
        platforms={accounts.map(({ id, name }) => ({ id, name }))}
        initialPlatform={chosen.id}
      />
    </>
  );
}
