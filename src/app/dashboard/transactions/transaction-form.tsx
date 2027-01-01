"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

import { addTransaction, type ActionState } from "@/app/dashboard/actions";
import { useCategoryLabel } from "@/components/budget/category-badge";
import { FormMessage } from "@/components/budget/form-message";
import { MoneyInput } from "@/components/budget/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { encodeLink, parseLink, type LinkOptions } from "@/lib/budget/links";
import type { Category, CategoryKind } from "@/lib/budget/types";
import { ASSET_CONFIG } from "@/lib/invest/assets";
import { companyLabel } from "@/lib/invest/sources";
import { useFormAction } from "@/lib/use-server-action";
import { cn } from "@/lib/utils";

const selectClass =
  "h-11 w-full rounded-xl border border-border bg-card px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm";

export function TransactionForm({
  income,
  expense,
  defaultDate,
  linkOptions,
}: {
  income: Category[];
  expense: Category[];
  defaultDate: string;
  linkOptions: LinkOptions;
}) {
  const t = useTranslations("transactions.form");
  const inv = useTranslations("investments");
  const [link, setLink] = useState("");
  const label = useCategoryLabel();
  const [kind, setKind] = useState<CategoryKind>("expense");
  const [state, formAction, isPending] = useFormAction<ActionState, FormData>(addTransaction, {});
  // Bumped after each successful save to clear the amount and note but keep kind, category and date.
  const [resetKey, setResetKey] = useState(0);

  useEffect(() => {
    if (state.ok) {
      setResetKey((k) => k + 1);
      setLink("");
    }
  }, [state]);

  const options = kind === "income" ? income : expense;
  const canLink = kind === "expense" && (linkOptions.goals.length > 0 || linkOptions.holdings.length > 0);
  const target = canLink ? parseLink(link) : "none";
  const investAsset = target && target !== "none" && target.kind === "invest" ? target.asset : null;

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div role="radiogroup" aria-label={t("kind")} className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1">
        {(["expense", "income"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            onClick={() => setKind(k)}
            className={cn(
              "cursor-pointer rounded-full py-2 text-sm font-semibold transition-colors",
              kind === k ? "bg-card shadow-sm" : "text-muted-foreground",
            )}
          >
            {t(k)}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="categoryId">{t("category")}</Label>
        <select
          key={kind}
          id="categoryId"
          name="categoryId"
          required
          className={selectClass}
        >
          {options.map((c) => (
            <option key={c.id} value={c.id}>
              {label(c)}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="amount">{t("amount")}</Label>
        <MoneyInput key={`amount-${resetKey}`} id="amount" name="amount" placeholder="0" required />
      </div>

      {canLink && (
        <div className="flex flex-col gap-2">
          <Label htmlFor="link">{t("link")}</Label>
          <select id="link" name="link" value={link} onChange={(e) => setLink(e.target.value)} className={selectClass}>
            <option value="">{t("noLink")}</option>
            {linkOptions.goals.length > 0 && (
              <optgroup label={t("linkGoals")}>
                {linkOptions.goals.map((g) => (
                  <option key={g.id} value={encodeLink({ kind: "goal", goalId: g.id })}>
                    {g.name}
                  </option>
                ))}
              </optgroup>
            )}
            {linkOptions.holdings.length > 0 && (
              <optgroup label={t("linkInvestments")}>
                {linkOptions.holdings.map((h) => (
                  <option key={`${h.asset}|${h.company}`} value={encodeLink({ kind: "invest", ...h })}>
                    {inv(`assets.${h.asset}`)} · {companyLabel(h.company)}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </div>
      )}

      {investAsset && (
        <div className={cn("grid gap-2", ASSET_CONFIG[investAsset].units.length > 1 ? "grid-cols-[1fr_auto]" : "grid-cols-1")}>
          <div className="flex flex-col gap-2">
            <Label htmlFor="linkQuantity">{t("linkQuantity")}</Label>
            <Input
              key={`${link}-${resetKey}`}
              id="linkQuantity"
              name="linkQuantity"
              inputMode={ASSET_CONFIG[investAsset].decimals > 0 ? "decimal" : "numeric"}
              autoComplete="off"
              required
              placeholder="1"
              className="text-right tabular-nums"
            />
          </div>
          {ASSET_CONFIG[investAsset].units.length > 1 ? (
            <div className="flex flex-col gap-2">
              <Label htmlFor="linkUnit">{t("linkUnit")}</Label>
              <select key={link} id="linkUnit" name="linkUnit" className={selectClass}>
                {ASSET_CONFIG[investAsset].units.map((u) => (
                  <option key={u} value={u}>
                    {inv(`units.${u}`)}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <input type="hidden" name="linkUnit" value={ASSET_CONFIG[investAsset].units[0]} />
          )}
          <p className="col-span-full text-xs text-muted-foreground">{t("linkInvestHint")}</p>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor="occurredOn">{t("date")}</Label>
        <Input id="occurredOn" name="occurredOn" type="date" defaultValue={defaultDate} required />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="note">{t("note")}</Label>
        <Input key={`note-${resetKey}`} id="note" name="note" maxLength={200} placeholder={t("notePlaceholder")} />
      </div>

      <FormMessage state={state} success={t("saved")} />

      <Button type="submit" size="lg" disabled={isPending || options.length === 0}>
        {isPending ? t("saving") : t("submit")}
      </Button>
    </form>
  );
}
