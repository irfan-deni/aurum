import type { Metadata } from "next";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in | Aurum" };

export default async function SignInPage({
  searchParams,
}: PageProps<"/auth/sign-in">) {
  const { reset } = await searchParams;
  return <SignInForm passwordChanged={reset === "done"} />;
}
