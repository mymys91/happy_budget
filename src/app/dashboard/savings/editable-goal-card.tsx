"use client";

import { useCallback, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Pencil } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { SavingsGoal } from "@/lib/savings/progress";

import { GoalForm } from "./goal-form";

type EditableGoalCardProps = {
  goal: SavingsGoal;
  /** Icon, name and deadline, rendered by the server page. */
  heading: ReactNode;
  /** Extra header buttons (e.g. archive). */
  actions: ReactNode;
  /** Progress, add-money form and history. Hidden while the goal is being edited. */
  children: ReactNode;
};

/** A goal card with a pencil button that swaps the body for an edit form. */
export function EditableGoalCard({ goal, heading, actions, children }: EditableGoalCardProps) {
  const t = useTranslations("savings");
  const [editing, setEditing] = useState(false);
  const stopEditing = useCallback(() => setEditing(false), []);

  return (
    <Card>
      <CardHeader className="flex-row items-start gap-4">
        {heading}
        {!editing && (
          <div className="flex shrink-0 items-center">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 text-muted-foreground"
              onClick={() => setEditing(true)}
              aria-label={t("editGoal")}
              title={t("editGoal")}
            >
              <Pencil />
            </Button>
            {actions}
          </div>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {editing ? <GoalForm goal={goal} onDone={stopEditing} /> : children}
      </CardContent>
    </Card>
  );
}
