"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

import { FormMessage } from "@/components/budget/form-message";
import { MoneyInput } from "@/components/budget/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionState } from "@/lib/action-helpers";
import { formatVnd, parseVndInput } from "@/lib/budget/money";
import { ASSET_CONFIG, ASSETS, type Asset, type QuantityUnit } from "@/lib/invest/assets";
import { SILVER_COMPANIES } from "@/lib/invest/sources";
import { parseQuantityInput } from "@/lib/invest/units";
import { useFormAction } from "@/lib/use-server-action";
import { cn } from "@/lib/utils";

import { addTrade } from "./actions";

const selectClass =
  "h-11 w-full rounded-xl border border-border bg-card px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm";

/** Holdings the user already has, per asset, so repeat buys are one tap. */
export type KnownNames = Partial<Record<Asset, string[]>>;

/** Silver offers the common companies; every asset also lists names the user already used. */
function nameOptions(asset: Asset, known: KnownNames): { value: string; label: string }[] {
  const common = asset === "silver" ? Object.entries(SILVER_COMPANIES).map(([key, s]) => ({ value: key, label: s.label })) : [];
  const own = (known[asset] ?? []).filter((n) => !(n in SILVER_COMPANIES)).map((n) => ({ value: n, label: n }));
  return [...common, ...own];
}

export function TradeForm({ today, known }: { today: string; known: KnownNames }) {
  const t = useTranslations("investments");
  const f = useTranslations("investments.form");
  const [asset, setAsset] = useState<Asset>("silver");
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const options = nameOptions(asset, known);
  const [company, setCompany] = useState<string>(options[0]?.value ?? "other");
  const [unit, setUnit] = useState<QuantityUnit>(ASSET_CONFIG.silver.units[0]);
  const [quantity, setQuantity] = useState("");
  const [priceText, setPriceText] = useState("");
  const [state, formAction, isPending] = useFormAction<ActionState, FormData>(addTrade, {});
  const [resetKey, setResetKey] = useState(0);
  const config = ASSET_CONFIG[asset];

  useEffect(() => {
    if (state.ok) {
      setQuantity("");
      setPriceText("");
      setResetKey((k) => k + 1);
    }
  }, [state]);

  function changeAsset(next: Asset) {
    setAsset(next);
    setCompany(nameOptions(next, known)[0]?.value ?? "other");
    setUnit(ASSET_CONFIG[next].units[0]);
  }

  // Live total, so people can check it against their receipt before saving.
  const q = parseQuantityInput(quantity, config.decimals);
  const p = parseVndInput(priceText);
  const total = q !== null && p !== null ? Math.round(q * p) : null;

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="side" value={side} />
      <div role="radiogroup" aria-label={f("side")} className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1">
        {(["buy", "sell"] as const).map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={side === s}
            onClick={() => setSide(s)}
            className={cn("cursor-pointer rounded-full py-2 text-sm font-semibold transition-colors", side === s ? "bg-card shadow-sm" : "text-muted-foreground")}
          >
            {f(s)}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="asset">{f("asset")}</Label>
        <select id="asset" name="asset" value={asset} onChange={(e) => changeAsset(e.target.value as Asset)} className={selectClass}>
          {ASSETS.map((a) => (
            <option key={a} value={a}>
              {t(`assets.${a}`)}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="company">{f(`names.${config.nameKind}`)}</Label>
        {options.length > 0 && (
          <select id="company" name="company" value={company} onChange={(e) => setCompany(e.target.value)} className={selectClass}>
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
            <option value="other">{f("otherCompany")}</option>
          </select>
        )}
        {options.length === 0 && <input type="hidden" name="company" value="other" />}
        {(company === "other" || options.length === 0) && (
          <Input
            key={asset}
            id={options.length === 0 ? "company" : undefined}
            name="otherCompany"
            maxLength={60}
            required
            placeholder={f(`namePlaceholders.${config.nameKind}`)}
            aria-label={f(`names.${config.nameKind}`)}
          />
        )}
      </div>

      <div className={cn("grid gap-2", config.units.length > 1 ? "grid-cols-[1fr_auto]" : "grid-cols-1")}>
        <div className="flex flex-col gap-2">
          <Label htmlFor="quantity">{f("quantity")}</Label>
          <Input
            id="quantity"
            name="quantity"
            inputMode={config.decimals > 0 ? "decimal" : "numeric"}
            autoComplete="off"
            required
            placeholder="1"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="text-right tabular-nums"
          />
        </div>
        {config.units.length > 1 ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor="unit">{f("unit")}</Label>
            <select id="unit" name="unit" value={unit} onChange={(e) => setUnit(e.target.value as QuantityUnit)} className={selectClass}>
              {config.units.map((u) => (
                <option key={u} value={u}>
                  {t(`units.${u}`)}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <input type="hidden" name="unit" value={unit} />
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="unitPrice">{f("pricePer", { unit: t(`units.${unit}`) })}</Label>
        <div onInput={(e) => setPriceText((e.target as HTMLInputElement).value)}>
          <MoneyInput key={resetKey} id="unitPrice" name="unitPrice" placeholder="0" required />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="occurredOn">{f("date")}</Label>
        <Input id="occurredOn" name="occurredOn" type="date" defaultValue={today} required />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="trade-note">{f("note")}</Label>
        <Input key={`note-${resetKey}`} id="trade-note" name="note" maxLength={200} placeholder={f("notePlaceholder")} />
      </div>

      {total !== null && (
        <p className="rounded-2xl bg-muted p-3 text-sm">
          {side === "buy" ? f("totalPaid") : f("totalReceived")} <b className="tabular-nums">{formatVnd(total)}</b>
        </p>
      )}

      <FormMessage state={state} success={f("saved")} />
      <Button type="submit" size="lg" disabled={isPending}>
        {isPending ? f("saving") : f("submit")}
      </Button>
    </form>
  );
}
