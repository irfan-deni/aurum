"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  createHolding,
  createWealthAccount,
  deleteHolding,
  deleteWealthAccount,
  saveValuations,
  updateHolding,
} from "@/db/queries/wealth";
import { requireUser } from "@/lib/auth/require-user";
import {
  accountInput,
  fieldErrors,
  holdingEditInput,
  holdingInput,
  isId,
  pastDate,
  preciseNumber,
  type FormState,
} from "@/lib/wealth/input";

// Every total depends on these rows, so all pages are refreshed.
function finish(path: string): never {
  revalidatePath("/", "layout");
  redirect(path);
}

export async function addPlatform(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireUser();
  const input = accountInput.safeParse(Object.fromEntries(formData));
  if (!input.success) return { errors: fieldErrors(input.error) };
  await createWealthAccount(input.data);
  finish("/holdings");
}

export async function removePlatform(accountId: string): Promise<FormState> {
  await requireUser();
  if (!isId(accountId)) return {};
  const problem = await deleteWealthAccount(accountId);
  if (problem) return { errors: { form: problem.message } };
  finish("/holdings");
}

export async function addHolding(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireUser();
  const input = holdingInput.safeParse(Object.fromEntries(formData));
  if (!input.success) return { errors: fieldErrors(input.error) };
  const problem = await createHolding(input.data);
  if (problem) return { errors: { [problem.field]: problem.message } };
  finish("/holdings");
}

export async function editHolding(
  holdingId: string,
  returnToZakat: boolean,
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireUser();
  if (!isId(holdingId)) return {};
  const input = holdingEditInput.safeParse(Object.fromEntries(formData));
  if (!input.success) return { errors: fieldErrors(input.error) };
  const problem = await updateHolding(holdingId, input.data);
  if (problem) return { errors: { [problem.field]: problem.message } };
  finish(returnToZakat ? "/zakat" : "/holdings");
}

export async function removeHolding(holdingId: string): Promise<FormState> {
  await requireUser();
  if (!isId(holdingId)) return {};
  const problem = await deleteHolding(holdingId);
  if (problem) return { errors: { form: problem.message } };
  finish("/holdings");
}

// Each holding's input is named after its id. Empty inputs stay unchanged.
export async function updateValues(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireUser();
  const errors: Record<string, string> = {};
  const date = pastDate.safeParse(formData.get("date"));
  if (!date.success) errors.date = date.error.issues[0].message;

  const values: { holdingId: string; value: string }[] = [];
  for (const [name, typed] of formData) {
    if (!isId(name) || typeof typed !== "string" || !typed.trim()) continue;
    const value = preciseNumber.safeParse(typed);
    if (value.success) values.push({ holdingId: name, value: value.data });
    else errors[name] = "Enter a number in RM, such as 1234.50.";
  }
  if (!date.success || Object.keys(errors).length > 0) return { errors };
  if (values.length === 0) {
    return { errors: { form: "Enter at least one value." } };
  }
  await saveValuations(date.data, values);
  finish("/holdings");
}
