"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { saveZakatSettings } from "@/db/queries/wealth";
import { requireUser } from "@/lib/auth/require-user";
import { fieldErrors, zakatInput, type FormState } from "@/lib/wealth/input";

export async function saveSettings(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireUser();
  const input = zakatInput.safeParse(Object.fromEntries(formData));
  if (!input.success) return { errors: fieldErrors(input.error) };
  const problem = await saveZakatSettings(input.data);
  if (problem) return { errors: { [problem.field]: problem.message } };
  revalidatePath("/zakat");
  redirect("/zakat");
}
