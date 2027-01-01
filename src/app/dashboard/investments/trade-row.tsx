"use client";

import { useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Link2, Pencil } from "lucide-react";

import { ConfirmActionButton } from "@/components/budget/confirm-action-button";
import { FormMessage } from "@/components/budget/form-message";
import { MoneyInput } from "@/components/budget/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionState } from "@/lib/action-helpers";
import { formatVnd } from "@/lib/budget/money";
import { ASSET_CONFIG } from "@/lib/invest/assets";
import { companyLabel } from "@/lib/invest/sources";
import type { Trade } from "@/lib/invest/types";
import { useFormAction } from "@/lib/use-server-action";
import { cn } from "@/lib/utils";

import { deleteTrade, updateTrade } from "./actions";

const selectClass =
  "h-11 w-full rounded-xl border border-border bg-card px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm";

/** "0,00000015" rather than "1.5e-7": fixed decimals, trailing zeros dropped, decimal comma. */
function quantityText(quantity: number, decimals: number): string {
  const fixed = quantity.toFixed(decimals);
  return (decimals > 0 ? fixed.replace(/0+$/, "").replace(/\.$/, "") : fixed).replace(".", ",");
}

/** One buy or sell in the history, with an inline form to fix it. Asset and name stay as they are. */
export function TradeRow({ trade: tr }: { trade: Trade }) {
  const t = useTranslations("investments");
  const h = useTranslations("investments.history");
  const format = useFormatter();
  const [editing, setEditing] = useState(false);
  const [state, formAction, isPending] = useFormAction<ActionState, FormData>(updateTrade, {});
  const config = ASSET_CONFIG[tr.asset];
  const unit = tr.asset === "crypto" ? tr.company : t(`units.${config.baseUnit}`);
  const linked = Boolean(tr.transaction_id);

  useEffect(() => {
    if (state.ok) setEditing(false);
  }, [state]);

  if (editing) {
    const id = (field: string) => `${field}-${tr.id}`;
    return (
      <li className="py-2.5">
        <form action={formAction} className="flex flex-col gap-3 rounded-2xl bg-muted p-3 text-sm">
          <input type="hidden" name="tradeId" value={tr.id} />
          <input type="hidden" name="asset" value={tr.asset} />
          <p className="font-semibold">
            {t(`assets.${tr.asset}`)} · {companyLabel(tr.company)}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1">
              <Label htmlFor={id("side")}>{t("form.side")}</Label>
              <select id={id("side")} name="side" defaultValue={tr.side} disabled={linked} className={selectClass}>
                <option value="buy">{t("form.buy")}</option>
                <option value="sell">{t("form.sell")}</option>
              </select>
              {linked && <input type="hidden" name="side" value="buy" />}
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor={id("quantity")}>{h("quantityIn", { unit })}</Label>
              <Input
                id={id("quantity")}
                name="quantity"
                defaultValue={quantityText(tr.quantity, config.decimals)}
                inputMode={config.decimals > 0 ? "decimal" : "numeric"}
                autoComplete="off"
                required
                className="text-right tabular-nums"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <Label htmlFor={id("amount")}>{tr.side === "buy" ? h("totalPaid") : h("totalReceived")}</Label>
              <MoneyInput id={id("amount")} name="amount" defaultValue={tr.amount} required />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor={id("date")}>{t("form.date")}</Label>
              <Input id={id("date")} name="occurredOn" type="date" defaultValue={tr.occurred_on} required />
            </div>
          </div>
          <Input name="note" defaultValue={tr.note ?? ""} maxLength={200} placeholder={t("form.note")} aria-label={t("form.note")} />
          {linked && <p className="text-xs text-muted-foreground">{h("linkedEditNote")}</p>}
          <FormMessage state={state} />
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={isPending}>
              {isPending ? t("form.saving") : t("form.submit")}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(false)}>
              {h("cancel")}
            </Button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className="flex items-center gap-2 py-2.5 text-sm">
      <span
        className={cn(
          "w-12 shrink-0 rounded-full py-0.5 text-center text-xs font-bold",
          tr.side === "buy" ? "bg-secondary text-secondary-foreground" : "bg-accent text-accent-foreground",
        )}
      >
        {h(tr.side)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold break-words">
          {companyLabel(tr.company)} · {format.number(tr.quantity, { maximumFractionDigits: config.decimals })} {unit}
        </p>
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          {linked && <Link2 className="size-3.5 shrink-0" aria-label={h("linked")} />}
          <span className="truncate">
            {format.dateTime(new Date(`${tr.occurred_on}T00:00:00`), { day: "numeric", month: "numeric", year: "numeric" })}
            {" · "}
            {t(`assets.${tr.asset}`)} · {h("perUnit", { price: formatVnd(Math.round(tr.amount / tr.quantity)), unit })}
            {tr.note && <> · {tr.note}</>}
          </span>
        </p>
      </div>
      <span className="shrink-0 font-bold tabular-nums">{formatVnd(tr.amount)}</span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-8 shrink-0 text-muted-foreground"
        onClick={() => setEditing(true)}
        aria-label={h("edit")}
        title={h("edit")}
      >
        <Pencil />
      </Button>
      <ConfirmActionButton action={deleteTrade.bind(null, tr.id)} label={h("delete")} confirmText={h("confirmDelete")} icon="trash" />
    </li>
  );
}
