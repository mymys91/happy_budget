"use client";

import { useActionState, useEffect, useState } from "react";
import { useTranslations } from "next-intl";

import { FormMessage } from "@/components/budget/form-message";
import { MoneyInput } from "@/components/budget/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionState } from "@/lib/action-helpers";
import { formatVnd, parseVndInput } from "@/lib/budget/money";
import { PRICE_SOURCES } from "@/lib/invest/sources";
import { parseQuantityInput, type QuantityUnit } from "@/lib/invest/units";
import { cn } from "@/lib/utils";

import { addTrade } from "./actions";

const selectClass =
  "h-11 w-full rounded-xl border border-border bg-card px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm";

export function TradeForm({ today, customCompanies }: { today: string; customCompanies: string[] }) {
  const t = useTranslations("investments.form");
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [company, setCompany] = useState<string>("phuquy");
  const [unit, setUnit] = useState<QuantityUnit>("luong");
  const [quantity, setQuantity] = useState("");
  const [priceText, setPriceText] = useState("");
  const [state, formAction, isPending] = useActionState<ActionState, FormData>(addTrade, {});
  const [resetKey, setResetKey] = useState(0);

  useEffect(() => {
    if (state.ok) {
      setQuantity("");
      setPriceText("");
      setResetKey((k) => k + 1);
    }
  }, [state]);

  // Live total, so people can check it against their receipt before saving.
  const q = parseQuantityInput(quantity);
  const p = parseVndInput(priceText);
  const total = q !== null && p !== null ? Math.round(q * p) : null;

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="side" value={side} />
      <div role="radiogroup" aria-label={t("side")} className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1">
        {(["buy", "sell"] as const).map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={side === s}
            onClick={() => setSide(s)}
            className={cn("cursor-pointer rounded-full py-2 text-sm font-semibold transition-colors", side === s ? "bg-card shadow-sm" : "text-muted-foreground")}
          >
            {t(s)}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="company">{t("company")}</Label>
        <select id="company" name="company" value={company} onChange={(e) => setCompany(e.target.value)} className={selectClass}>
          {Object.entries(PRICE_SOURCES).map(([key, source]) => (
            <option key={key} value={key}>
              {source.label}
            </option>
          ))}
          {customCompanies.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
          <option value="other">{t("otherCompany")}</option>
        </select>
        {company === "other" && <Input name="otherCompany" maxLength={60} required placeholder={t("otherPlaceholder")} aria-label={t("otherCompany")} />}
      </div>

      <div className="grid grid-cols-[1fr_auto] gap-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="quantity">{t("quantity")}</Label>
          <Input
            id="quantity"
            name="quantity"
            inputMode="decimal"
            autoComplete="off"
            required
            placeholder="1"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="text-right tabular-nums"
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="unit">{t("unit")}</Label>
          <select id="unit" name="unit" value={unit} onChange={(e) => setUnit(e.target.value as QuantityUnit)} className={selectClass}>
            <option value="luong">{t("luong")}</option>
            <option value="kg">{t("kg")}</option>
          </select>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="unitPrice">{unit === "kg" ? t("pricePerKg") : t("pricePerLuong")}</Label>
        <div onInput={(e) => setPriceText((e.target as HTMLInputElement).value)}>
          <MoneyInput key={resetKey} id="unitPrice" name="unitPrice" placeholder="0" required />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="occurredOn">{t("date")}</Label>
        <Input id="occurredOn" name="occurredOn" type="date" defaultValue={today} required />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="trade-note">{t("note")}</Label>
        <Input key={`note-${resetKey}`} id="trade-note" name="note" maxLength={200} placeholder={t("notePlaceholder")} />
      </div>

      {total !== null && (
        <p className="rounded-2xl bg-muted p-3 text-sm">
          {side === "buy" ? t("totalPaid") : t("totalReceived")} <b className="tabular-nums">{formatVnd(total)}</b>
        </p>
      )}

      <FormMessage state={state} success={t("saved")} />
      <Button type="submit" size="lg" disabled={isPending}>
        {isPending ? t("saving") : t("submit")}
      </Button>
    </form>
  );
}
