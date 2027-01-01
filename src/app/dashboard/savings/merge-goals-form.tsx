"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Merge } from "lucide-react";

import { FormMessage } from "@/components/budget/form-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ActionState } from "@/lib/action-helpers";
import { formatVnd } from "@/lib/budget/money";
import type { SavingsGoal } from "@/lib/savings/progress";
import { useActionTransition } from "@/lib/use-server-action";
import { cn } from "@/lib/utils";

import { mergeGoals } from "./actions";

/** Pick goals in the order they should become milestones of one new goal. */
export function MergeGoalsForm({ goals }: { goals: Pick<SavingsGoal, "id" | "name" | "target">[] }) {
  const t = useTranslations("savings.merge");
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [state, setState] = useState<ActionState>({});
  const [isPending, startTransition] = useActionTransition();

  const toggle = (id: string) => setPicked((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]));

  function close() {
    setOpen(false);
    setPicked([]);
    setName("");
  }

  function merge() {
    if (!window.confirm(t("confirm"))) return;
    startTransition(async () => {
      const result = await mergeGoals(picked, name);
      setState(result);
      if (result.ok) close();
    });
  }

  if (!open) {
    return (
      <div className="flex flex-col gap-2">
        <Button type="button" variant="secondary" size="sm" onClick={() => { setState({}); setOpen(true); }}>
          <Merge /> {t("open")}
        </Button>
        <FormMessage state={state} success={t("done")} />
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        merge();
      }}
      className="flex flex-col gap-3 rounded-2xl bg-muted p-3"
    >
      <p className="text-sm font-semibold">{t("open")}</p>
      <p className="text-xs text-muted-foreground">{t("hint")}</p>
      <ul className="flex flex-col gap-1.5">
        {goals.map((goal) => {
          const order = picked.indexOf(goal.id) + 1;
          return (
            <li key={goal.id}>
              <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-card px-3 py-2 text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring">
                <input type="checkbox" className="sr-only" checked={order > 0} onChange={() => toggle(goal.id)} />
                <span
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-full border border-border text-xs font-bold",
                    order > 0 && "border-primary bg-primary text-primary-foreground",
                  )}
                >
                  {order || ""}
                </span>
                <span className="min-w-0 flex-1 truncate">{goal.name}</span>
                <span className="text-xs tabular-nums text-muted-foreground">{formatVnd(goal.target)}</span>
              </label>
            </li>
          );
        })}
      </ul>
      <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required placeholder={t("name")} aria-label={t("name")} />
      <FormMessage state={state} />
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={isPending || picked.length < 2}>
          {isPending ? t("merging") : t("submit")}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={close}>
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}
