"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Pencil } from "lucide-react";

import { FormMessage } from "@/components/budget/form-message";
import { MoneyInput } from "@/components/budget/money-input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { ActionState } from "@/lib/action-helpers";
import type { Asset } from "@/lib/invest/assets";
import { useFormAction } from "@/lib/use-server-action";

import { setHoldingPrice } from "./actions";

/** "Update price" for a holding. The price is per base unit. */
export function PriceForm({ asset, company, unit, current }: { asset: Asset; company: string; unit: string; current: number | null }) {
  const t = useTranslations("investments.holding");
  const [open, setOpen] = useState(false);
  const [state, formAction, isPending] = useFormAction<ActionState, FormData>(setHoldingPrice, {});
  const id = `price-${asset}-${company}`;

  useEffect(() => {
    if (state.ok) setOpen(false);
  }, [state]);

  if (!open) {
    return (
      <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => setOpen(true)}>
        <Pencil /> {t("updatePrice")}
      </Button>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-2 rounded-2xl bg-muted/60 p-3">
      <input type="hidden" name="asset" value={asset} />
      <input type="hidden" name="company" value={company} />
      <Label htmlFor={id}>{t("priceLabel", { unit })}</Label>
      <MoneyInput id={id} name="price" defaultValue={current} placeholder="0" required autoFocus />
      <FormMessage state={state} />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
          {t("cancel")}
        </Button>
        <Button type="submit" size="sm" disabled={isPending}>
          {t("savePrice")}
        </Button>
      </div>
    </form>
  );
}
