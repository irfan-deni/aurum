import { z } from "zod";
import { todayInMalaysia } from "@/lib/format";
import { CATEGORIES, PLATFORMS, TRANSACTION_TYPES } from "./options";

// Checks for everything typed into the wealth forms. Each message is written
// for the person filling in the form.

// Accepts "RM 1,234.50" as well as "1234.5".
const cleanNumber = z.string().transform((s) => s.replace(/rm|[,\s]/gi, ""));

const decimal = (places: number, message: string) =>
  cleanNumber.pipe(
    z.string().regex(new RegExp(`^\\d{1,15}(\\.\\d{1,${places}})?$`), message),
  );
const isPositive = (value: string) => /[1-9]/.test(value);

const ringgit = decimal(2, "Enter an amount in RM, such as 1234.50.");
const positiveRinggit = ringgit.refine(
  isPositive,
  "Enter an amount above zero.",
);
export const preciseNumber = decimal(
  10,
  "Enter a number with up to 10 decimals.",
);

const name = z
  .string()
  .trim()
  .min(1, "Enter a name.")
  .max(80, "Use 80 characters or fewer.");

const calendarDate = z.iso.date("Enter a date.");
export const pastDate = calendarDate
  .refine((d) => d >= "1970-01-01", "Enter a later date.")
  .refine((d) => d <= todayInMalaysia(), "The date cannot be in the future.");

const emptyToNull = z
  .string()
  .trim()
  .transform((s) => s || null);

export const accountInput = z.object({
  name,
  platform: z.enum(PLATFORMS, "Choose a platform."),
});

const zakat = {
  zakatRule: z.enum(
    ["full", "amount", "none", "undecided"],
    "Choose how zakat treats this.",
  ),
  zakatAmount: z.string().optional(),
};

// Empty means the price is typed. The server checks that the source exists.
const priceSource = emptyToNull.pipe(
  z
    .string()
    .regex(/^(gold|[A-Z0-9]{2,12}MYR)$/, "Choose a price from the list.")
    .nullable(),
);

// The amount only matters, and is only checked, for the "set amount" rule.
function checkZakat<
  T extends { zakatRule: string; zakatAmount?: string | undefined },
>(value: T, context: z.RefinementCtx) {
  if (value.zakatRule !== "amount") return { ...value, zakatAmount: null };
  const amount = ringgit.safeParse(value.zakatAmount ?? "");
  if (!amount.success) {
    context.addIssue({
      code: "custom",
      path: ["zakatAmount"],
      message: "Enter the amount to count, in RM.",
    });
    return z.NEVER;
  }
  return { ...value, zakatAmount: amount.data };
}

export const holdingInput = z
  .object({
    accountId: z.uuid("Choose a platform."),
    name,
    category: z.enum(CATEGORIES, "Choose a type."),
    tracking: z.enum(["units", "value"], "Choose how you will update it."),
    unitLabel: emptyToNull.pipe(
      z.string().max(12, "Use 12 characters or fewer.").nullable(),
    ),
    priceSource,
    ...zakat,
  })
  .transform(checkZakat);
export type HoldingInput = z.infer<typeof holdingInput>;

export const holdingEditInput = z
  .object({ name, priceSource, ...zakat })
  .transform(checkZakat);
export type HoldingEditInput = z.infer<typeof holdingEditInput>;

export const notesInput = z.object({
  notes: emptyToNull.pipe(
    z.string().max(1000, "Use 1,000 characters or fewer.").nullable(),
  ),
});

const keyPart = z
  .string()
  .trim()
  .regex(/^[\w-]{4,200}$/, "Copy this exactly as Luno shows it.");
export const lunoKeyInput = z.object({
  id: keyPart,
  secret: keyPart,
  isReadOnly: z.literal("yes", "Confirm that the key is read-only."),
});

export const lunoValueInput = z.object({
  reference: z.string().min(1).max(250),
  value: ringgit,
});

export const transactionInput = z
  .object({
    type: z.enum(TRANSACTION_TYPES, "Choose a type."),
    accountId: z.string().optional(),
    holdingId: z.string().optional(),
    date: pastDate,
    quantity: emptyToNull.nullable().optional(),
    amount: positiveRinggit,
    fee: z.string().transform((s, context) => {
      if (s.trim() === "") return "0";
      const fee = ringgit.safeParse(s);
      if (fee.success) return fee.data;
      context.addIssue({
        code: "custom",
        message: "Enter the fee in RM, or leave it empty.",
      });
      return z.NEVER;
    }),
    external: z.enum(["yes", "no"]).optional(),
    notes: emptyToNull.pipe(
      z.string().max(1000, "Use 1,000 characters or fewer.").nullable(),
    ),
  })
  .transform((value, context) => {
    const isTrade = value.type === "buy" || value.type === "sell";
    const target = isTrade ? value.holdingId : value.accountId;
    if (!z.uuid().safeParse(target).success) {
      context.addIssue({
        code: "custom",
        path: [isTrade ? "holdingId" : "accountId"],
        message: isTrade ? "Choose a holding." : "Choose a platform.",
      });
      return z.NEVER;
    }
    let quantity: string | null = null;
    if (isTrade && value.quantity) {
      const parsed = preciseNumber.safeParse(value.quantity);
      if (!parsed.success || !isPositive(parsed.data)) {
        context.addIssue({
          code: "custom",
          path: ["quantity"],
          message: "Enter a quantity above zero, with up to 10 decimals.",
        });
        return z.NEVER;
      }
      quantity = parsed.data;
    }
    return {
      type: value.type,
      date: value.date,
      amount: value.amount,
      fee: value.fee,
      notes: value.notes,
      quantity,
      targetId: target as string,
      external: isTrade && value.external === "yes",
    };
  });
export type TransactionInput = z.infer<typeof transactionInput>;

const yearStart = emptyToNull.pipe(pastDate.nullable());
export const zakatInput = z.discriminatedUnion(
  "nisabSource",
  [
    z.object({ nisabSource: z.literal("auto"), yearStart }),
    z.object({
      nisabSource: z.enum(["gold", "official"]),
      nisabValue: positiveRinggit,
      nisabDate: pastDate,
      yearStart,
    }),
  ],
  "Choose how to set nisab.",
);
export type ZakatInput = z.infer<typeof zakatInput>;

// Shared result of every form action: one message per field, or "form".
export type FormState = { errors?: Record<string, string> };

export function fieldErrors(error: z.ZodError) {
  const errors: Record<string, string> = {};
  for (const { path, message } of error.issues) {
    errors[String(path[0] ?? "form")] ??= message;
  }
  return errors;
}

export function isId(value: unknown): value is string {
  return z.uuid().safeParse(value).success;
}
