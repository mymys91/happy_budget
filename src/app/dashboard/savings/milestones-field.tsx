"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, Flag, Plus, Trash2 } from "lucide-react";

import { MoneyInput } from "@/components/budget/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatVnd } from "@/lib/budget/money";
import { MAX_MILESTONES, milestonesTotal, type Milestone } from "@/lib/savings/milestones";

type Row = Milestone & { key: number };

/**
 * The goal's target: one amount, or a list of milestones whose amounts add up to it.
 * The milestones are posted as JSON in the "milestones" field ("[]" for a plain goal).
 */
export function TargetField({ target, milestones }: { target?: number; milestones?: Milestone[] }) {
  const t = useTranslations("savings.milestones");
  const id = useId();
  const [rows, setRows] = useState<Row[]>(() => (milestones ?? []).map((m, key) => ({ ...m, key })));
  const [amount, setAmount] = useState(target ?? 0);

  const change = (key: number, fields: Partial<Milestone>) => setRows((all) => all.map((row) => (row.key === key ? { ...row, ...fields } : row)));
  const add = () => setRows((all) => [...all, emptyRow(all)]);
  /** Turns the single amount into the first milestone, with an empty one after it. */
  const split = () => {
    const first: Row = { name: "", amount, deadline: null, key: 0 };
    setRows([first, emptyRow([first])]);
  };
  const remove = (key: number) => {
    const left = rows.filter((row) => row.key !== key);
    if (left.length === 0) setAmount(0);
    setRows(left);
  };
  const moveUp = (index: number) =>
    setRows((all) => {
      const next = [...all];
      [next[index - 1], next[index]] = [next[index], next[index - 1]];
      return next;
    });

  const posted = <input type="hidden" name="milestones" value={JSON.stringify(rows.map(({ name, amount, deadline }) => ({ name, amount, deadline })))} />;

  if (rows.length === 0) {
    return (
      <div className="flex flex-col gap-2">
        {posted}
        <Label htmlFor={id}>{t("target")}</Label>
        <MoneyInput id={id} name="target" defaultValue={amount} onValueChange={setAmount} placeholder="0" required />
        <Button type="button" variant="ghost" size="sm" className="self-start" onClick={split}>
          <Flag /> {t("split")}
        </Button>
      </div>
    );
  }

  return (
    <fieldset className="flex flex-col gap-2">
      {posted}
      <legend className="mb-1 text-sm font-medium">{t("title")}</legend>
      <p className="text-xs text-muted-foreground">{t("hint")}</p>
      <ol className="flex flex-col gap-2">
        {rows.map((row, index) => {
          const number = index + 1;
          return (
            <li key={row.key} className="flex flex-col gap-2 rounded-2xl bg-muted p-3">
              <div className="flex items-center gap-1">
                <span className="flex-1 text-sm font-semibold">{t("unnamed", { number })}</span>
                <IconButton label={t("moveUp", { number })} disabled={index === 0} onClick={() => moveUp(index)}>
                  <ArrowUp />
                </IconButton>
                <IconButton label={t("moveDown", { number })} disabled={index === rows.length - 1} onClick={() => moveUp(index + 1)}>
                  <ArrowDown />
                </IconButton>
                <IconButton label={t("remove", { number })} onClick={() => remove(row.key)}>
                  <Trash2 />
                </IconButton>
              </div>
              <Input
                value={row.name}
                onChange={(e) => change(row.key, { name: e.target.value })}
                maxLength={60}
                placeholder={t("namePlaceholder")}
                aria-label={t("nameLabel", { number })}
              />
              <MoneyInput
                defaultValue={row.amount}
                onValueChange={(value) => change(row.key, { amount: value })}
                placeholder="0"
                required
                aria-label={t("amountLabel", { number })}
              />
              <div className="flex flex-col gap-1">
                <Label htmlFor={`${id}-${row.key}`} className="text-xs text-muted-foreground">
                  {t("deadline")}
                </Label>
                <Input
                  id={`${id}-${row.key}`}
                  type="date"
                  value={row.deadline ?? ""}
                  onChange={(e) => change(row.key, { deadline: e.target.value || null })}
                />
              </div>
              {index > 0 && (
                <p className="text-right text-xs text-muted-foreground">
                  {t("totalUpTo", { amount: formatVnd(milestonesTotal(rows.slice(0, number))) })}
                </p>
              )}
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" variant="secondary" size="sm" onClick={add} disabled={rows.length >= MAX_MILESTONES}>
          <Plus /> {t("add")}
        </Button>
        <p className="text-sm font-semibold tabular-nums">{t("total", { amount: formatVnd(milestonesTotal(rows)) })}</p>
      </div>
    </fieldset>
  );
}

function emptyRow(rows: Row[]): Row {
  return { name: "", amount: 0, deadline: null, key: Math.max(-1, ...rows.map((row) => row.key)) + 1 };
}

function IconButton({ label, ...props }: { label: string } & React.ComponentProps<typeof Button>) {
  return <Button type="button" variant="ghost" size="icon" className="size-8 text-muted-foreground" aria-label={label} title={label} {...props} />;
}
