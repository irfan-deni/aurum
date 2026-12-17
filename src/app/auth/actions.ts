"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { isAllowedEmail } from "@/lib/auth/allowed-emails";
import { auth } from "@/lib/auth/server";

export type FormState = { error?: string; email?: string; codeSent?: boolean };

const email = z.string().trim().pipe(z.email());

const signInSchema = z.object({ email, password: z.string().min(1).max(128) });

export async function signIn(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const input = signInSchema.safeParse(Object.fromEntries(formData));
  if (!input.success) return { error: "Enter your email and password." };

  const { error } = await auth.signIn.email(input.data);
  if (error) {
    // Do not reveal whether the email exists.
    const rejected = error.status === 401 || error.status === 403;
    if (!rejected) console.error("Sign-in failed:", error);
    return {
      email: input.data.email,
      error: rejected
        ? "The email or password is incorrect."
        : error.status === 429
          ? "Too many attempts. Wait a minute, then try again."
          : "Sign-in is unavailable right now. Try again shortly.",
    };
  }
  redirect("/");
}

export async function signOut() {
  await auth.signOut();
  redirect("/auth/sign-in");
}

export async function requestResetCode(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const input = email.safeParse(formData.get("email"));
  if (!input.success) return { error: "Enter a valid email address." };

  if (isAllowedEmail(input.data)) {
    const { error } = await auth.emailOtp.sendVerificationOtp({
      email: input.data,
      type: "forget-password",
    });
    if (error) console.error("Sending a reset code failed:", error);
  }
  // Same answer either way, so this form cannot be used to discover users.
  return { email: input.data, codeSent: true };
}

const resetSchema = z.object({
  email,
  otp: z.string().trim().min(4).max(12),
  password: z.string().min(10).max(128),
});

export async function resetPassword(
  previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const input = resetSchema.safeParse({
    ...Object.fromEntries(formData),
    email: previous.email,
  });
  if (!input.success) {
    return {
      ...previous,
      error: "Enter the code, and a password of at least 10 characters.",
    };
  }

  const { error } = await auth.emailOtp.resetPassword(input.data);
  if (error) {
    return {
      ...previous,
      error:
        "That code is wrong or has expired. To get a new one, go back to sign in and start again.",
    };
  }
  redirect("/auth/sign-in?reset=done");
}
