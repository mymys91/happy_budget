"use server";

import { z } from "zod";

import { failed, invalid, isoDate, money, note, refresh, type ActionState } from "@/lib/action-helpers";
import { ASSET_CONFIG, ASSETS, isUnitOf } from "@/lib/invest/assets";
import { parseQuantityInput, toBaseQuantity } from "@/lib/invest/units";
import { createClient } from "@/lib/supabase/server";

/** Investment buys, sells and typed prices. Row Level Security keeps every row the user's own. */

const holdingName = z.string().trim().min(1).max(60);

const tradeSchema = z
  .object({
    asset: z.enum(ASSETS),
    side: z.enum(["buy", "sell"]),
    company: holdingName,
    otherCompany: z.string().trim().max(60).optional(),
    unit: z.string(),
    quantity: z.string(),
    unitPrice: money, // per `unit`
    occurredOn: isoDate,
    note,
  })
  // "other" means the person typed a new name themselves.
  .transform((t) => ({ ...t, company: t.company === "other" ? (t.otherCompany ?? "") : t.company }))
  .transform((t, ctx) => {
    const quantity = parseQuantityInput(t.quantity, ASSET_CONFIG[t.asset].decimals);
    if (!t.company || quantity === null || !isUnitOf(t.asset, t.unit)) {
      ctx.addIssue({ code: "custom", message: "invalidInput" });
      return z.NEVER;
    }
    return { ...t, quantity, unit: t.unit };
  });

export async function addTrade(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = tradeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error.issues);

  const { asset, side, company, unit, quantity, unitPrice, occurredOn, note: tradeNote } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("investment_trades").insert({
    asset,
    company,
    side,
    quantity: toBaseQuantity(quantity, unit, asset),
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

const priceSchema = z.object({ asset: z.enum(ASSETS), company: holdingName, price: money });

/** Saves today's price for a holding without an automatic price (VND per base unit). */
export async function setHoldingPrice(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = priceSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error.issues);

  const supabase = await createClient();
  const { error } = await supabase
    .from("holding_prices")
    .upsert({ ...parsed.data, updated_at: new Date().toISOString() }, { onConflict: "user_id,asset,company" });
  if (error) return failed("saving holding price", error);

  refresh();
  return { ok: true };
}

const tradeEditSchema = z
  .object({
    tradeId: z.uuid(),
    asset: z.enum(ASSETS),
    side: z.enum(["buy", "sell"]),
    quantity: z.string(), // in the asset's base unit
    amount: money, // total VND
    occurredOn: isoDate,
    note,
  })
  .transform((t, ctx) => {
    const quantity = parseQuantityInput(t.quantity, ASSET_CONFIG[t.asset].decimals);
    if (quantity === null) {
      ctx.addIssue({ code: "custom", message: "invalidInput" });
      return z.NEVER;
    }
    return { ...t, quantity };
  });

/** Edits a trade. A buy paid by an expense updates that expense too (see update_investment_trade()). */
export async function updateTrade(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = tradeEditSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error.issues);

  const { tradeId, side, quantity, amount, occurredOn, note: tradeNote } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_investment_trade", {
    p_trade_id: tradeId,
    p_side: side,
    p_quantity: quantity,
    p_amount: amount,
    p_occurred_on: occurredOn,
    p_note: tradeNote,
  });
  if (error) return failed("updating trade", error);

  refresh();
  return { ok: true };
}
