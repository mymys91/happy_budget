import { revalidatePath } from "next/cache";
import { z } from "zod";

import { parseVndInput } from "@/lib/budget/money";

/**
 * Shared pieces for the server actions under src/app/dashboard.
 * `error` values are translation keys under "budgetErrors".
 */
export type ActionState = { ok?: boolean; error?: ActionError };
export type ActionError = "invalidAmount" | "invalidMaturity" | "invalidDeadline" | "invalidInput" | "saveFailed";

/** A money field as typed ("1.500.000") -> whole VND greater than 0. */
export const money = z.string().transform((value, ctx) => {
  const amount = parseVndInput(value);
  if (amount === null || amount <= 0) {
    ctx.addIssue({ code: "custom", message: "invalidAmount" });
    return z.NEVER;
  }
  return amount;
});

/** Like `money`, but empty, 0 or a missing field means 0. */
export const optionalMoney = z
  .string()
  .default("")
  .transform((value, ctx) => {
    if (value.trim() === "") return 0;
    const amount = parseVndInput(value);
    if (amount === null || amount < 0) {
      ctx.addIssue({ code: "custom", message: "invalidAmount" });
      return z.NEVER;
    }
    return amount;
  });

export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** Optional short note: trimmed, empty becomes null. */
export const note = z
  .string()
  .trim()
  .max(200)
  .optional()
  .transform((v) => v || null);

/** Re-render every signed-in page so totals stay in sync after a change. */
export function refresh() {
  revalidatePath("/dashboard", "layout");
}

/** Logs the real database error for the server logs and gives the form a friendly key. */
export function failed(context: string, error: { message: string; code?: string }): ActionState {
  console.error(`[actions] ${context} failed`, error);
  return { error: "saveFailed" };
}

export function invalid(issues: z.core.$ZodIssue[]): ActionState {
  const specific = (["invalidAmount", "invalidMaturity", "invalidDeadline"] as const).find((key) => issues.some((i) => i.message === key));
  return { error: specific ?? "invalidInput" };
}
