import type { Metadata } from "next";
import { PlatformForm } from "./platform-form";

export const metadata: Metadata = { title: "Add platform | Aurum" };

export default function NewPlatformPage() {
  return (
    <>
      <h1 className="text-xl font-semibold">Add a platform</h1>
      <PlatformForm />
    </>
  );
}
