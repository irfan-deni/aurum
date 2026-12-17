"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  connectLuno,
  disconnectLuno,
  settleLunoCheck,
  syncLuno,
} from "@/db/queries/luno";
import { requireUser } from "@/lib/auth/require-user";
import {
  fieldErrors,
  lunoKeyInput,
  lunoValueInput,
  type FormState,
} from "@/lib/wealth/input";

const refresh = () => revalidatePath("/", "layout");

export async function connect(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireUser();
  const input = lunoKeyInput.safeParse(Object.fromEntries(formData));
  if (!input.success) return { errors: fieldErrors(input.error) };
  const { id, secret } = input.data;
  const problem = await connectLuno({ id, secret });
  if (problem) return { errors: { form: problem } };
  refresh();
  redirect("/holdings/luno"); // which starts the first sync
}

export async function syncNow() {
  await requireUser();
  await syncLuno({ force: true });
  refresh();
}

// Called when a page opens. Does nothing if the last sync was recent.
export async function syncIfDue() {
  await requireUser();
  const hasMore = await syncLuno({ force: false });
  refresh();
  return hasMore;
}

export async function settle(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireUser();
  const input = lunoValueInput.safeParse(Object.fromEntries(formData));
  if (!input.success) return { errors: fieldErrors(input.error) };
  const problem = await settleLunoCheck(input.data.reference, input.data.value);
  if (problem) return { errors: { value: problem } };
  refresh();
  return {};
}

export async function disconnect(removeEntries: boolean): Promise<FormState> {
  await requireUser();
  const problem = await disconnectLuno({
    removeEntries: removeEntries === true,
  });
  if (problem) return { errors: { form: problem } };
  refresh();
  redirect("/holdings");
}
