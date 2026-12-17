"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  createAccount,
  issueToken,
  revokeToken,
} from "@/db/queries/mt4-accounts";
import { requireUser } from "@/lib/auth/require-user";

const required = z.string().trim().min(1).max(128);

const accountSchema = z.object({
  label: required,
  broker: required,
  server: required,
  login: z
    .string()
    .trim()
    .regex(/^\d{1,20}$/),
  mode: z.enum(["demo", "live"]),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/),
});

type Field = keyof z.infer<typeof accountSchema>;
const MESSAGES: Record<Field, string> = {
  label: "Enter a name for the account.",
  broker: "Enter the broker's name.",
  server: "Enter the MT4 server name.",
  login: "Enter the MT4 account number, digits only.",
  mode: "Choose demo or live.",
  currency: "Enter a 3-letter currency code, such as USD.",
};

export type AddAccountState = {
  errors?: Partial<Record<Field | "form", string>>;
  values?: Record<string, string>;
  added?: string;
};

export async function addAccount(
  _previous: AddAccountState,
  formData: FormData,
): Promise<AddAccountState> {
  await requireUser();
  const values = Object.fromEntries(
    Object.keys(MESSAGES).map((key) => [key, String(formData.get(key) ?? "")]),
  );
  const input = accountSchema.safeParse(values);
  if (!input.success) {
    const fields = input.error.issues.map((issue) => issue.path[0] as Field);
    return {
      values,
      errors: Object.fromEntries(fields.map((f) => [f, MESSAGES[f]])),
    };
  }
  if (!(await createAccount(input.data))) {
    return {
      values,
      errors: { form: "That account number and server are already added." },
    };
  }
  revalidatePath("/mt4/accounts");
  return { added: input.data.label };
}

// Account ids come from the browser, so they are checked like any other input.
export async function createEaToken(accountId: string) {
  await requireUser();
  const token = await issueToken(z.uuid().parse(accountId));
  revalidatePath("/mt4/accounts");
  return token;
}

export async function revokeEaToken(accountId: string) {
  await requireUser();
  await revokeToken(z.uuid().parse(accountId));
  revalidatePath("/mt4/accounts");
}
