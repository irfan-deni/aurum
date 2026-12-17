"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  deleteTransaction,
  saveNotes,
  saveTransaction,
} from "@/db/queries/wealth";
import { requireUser } from "@/lib/auth/require-user";
import {
  fieldErrors,
  isId,
  notesInput,
  transactionInput,
  type FormState,
} from "@/lib/wealth/input";

async function save(formData: FormData, id?: string): Promise<FormState> {
  const input = transactionInput.safeParse(Object.fromEntries(formData));
  if (!input.success) return { errors: fieldErrors(input.error) };
  const problem = await saveTransaction(input.data, id);
  if (problem) return { errors: { [problem.field]: problem.message } };
  revalidatePath("/", "layout");
  redirect("/journal");
}

export async function addEntry(_previous: FormState, formData: FormData) {
  await requireUser();
  return save(formData);
}

export async function editEntry(
  id: string,
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireUser();
  if (!isId(id)) return {};
  return save(formData, id);
}

export async function editNotes(
  id: string,
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireUser();
  if (!isId(id)) return {};
  const input = notesInput.safeParse(Object.fromEntries(formData));
  if (!input.success) return { errors: fieldErrors(input.error) };
  await saveNotes(id, input.data.notes);
  revalidatePath("/", "layout");
  redirect("/journal");
}

export async function removeEntry(id: string): Promise<FormState> {
  await requireUser();
  if (!isId(id)) return {};
  const problem = await deleteTransaction(id);
  if (problem) return { errors: { form: problem.message } };
  revalidatePath("/", "layout");
  redirect("/journal");
}
