"use server";

import { z } from "zod";

import { failed, invalid, isoDate, money, note, refresh, type ActionState } from "@/lib/action-helpers";
import { parseQuantityInput, toLuong } from "@/lib/invest/units";
import { createClient } from "@/lib/supabase/server";

/** Investment buys and sells. Row Level Security keeps every trade the user's own. */

const tradeSchema = z
  .object({
    side: z.enum(["buy", "sell"]),
    company: z.string().trim().min(1).max(60),
    otherCompany: z.string().trim().max(60).optional(),
    unit: z.enum(["luong", "kg"]),
    quantity: z.string().transform((value, ctx) => {
      const quantity = parseQuantityInput(value);
      if (quantity === null) {
        ctx.addIssue({ code: "custom", message: "invalidInput" });
        return z.NEVER;
      }
      return quantity;
    }),
    unitPrice: money, // per lượng or per kg, matching `unit`
    occurredOn: isoDate,
    note,
  })
  // "other" means the person typed the company name themselves.
  .transform((t) => ({ ...t, company: t.company === "other" ? (t.otherCompany ?? "") : t.company }))
  .refine((t) => t.company.length > 0);

export async function addTrade(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = tradeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error.issues);

  const { side, company, unit, quantity, unitPrice, occurredOn, note: tradeNote } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("investment_trades").insert({
    asset: "silver",
    company,
    side,
    quantity: toLuong(quantity, unit),
    // Total from what was typed, before converting units, so a 1 kg bar keeps its exact price.
    amount: Math.round(quantity * unitPrice),
    occurred_on: occurredOn,
    note: tradeNote,
  });
  if (error) return failed("adding trade", error);

  refresh();
  return { ok: true };
}

export async function deleteTrade(id: string): Promise<ActionState> {
  if (!z.uuid().safeParse(id).success) return { error: "invalidInput" };
  const supabase = await createClient();
  const { error } = await supabase.from("investment_trades").delete().eq("id", id);
  if (error) return failed("deleting trade", error);
  refresh();
  return { ok: true };
}
