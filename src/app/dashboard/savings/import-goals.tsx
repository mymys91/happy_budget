"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { FileUp } from "lucide-react";

import { FormMessage } from "@/components/budget/form-message";
import { Button } from "@/components/ui/button";
import type { ActionState } from "@/lib/action-helpers";
import { formatVnd } from "@/lib/budget/money";
import { parseSavingsFile, type ImportGoal, type ParsedSavingsFile } from "@/lib/savings/transfer";
import { useActionTransition } from "@/lib/use-server-action";

import { importGoals } from "./actions";

type Candidate = { goal: ImportGoal; included: boolean; exists: boolean };
const SHOWN_PROBLEMS = 8;

/** Pick an exported Excel file -> check its goals -> add the ticked ones as new goals. */
export function ImportGoals({ existingNames }: { existingNames: string[] }) {
  const t = useTranslations("savings.importGoals");
  const fileRef = useRef<HTMLInputElement>(null);
  const [failure, setFailure] = useState<Extract<ParsedSavingsFile, { ok: false }> | null>(null);
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [state, setState] = useState<ActionState>({});
  const [isPending, startTransition] = useActionTransition();

  function load(file: File) {
    setState({});
    setFailure(null);
    setCandidates(null);
    startTransition(async () => {
      const result = await parseSavingsFile(await file.arrayBuffer());
      if (!result.ok) return setFailure(result);
      // Goals the user already has start unticked, so importing an old export does not double them.
      setCandidates(
        result.goals.map((goal) => {
          const exists = existingNames.includes(goal.name);
          return { goal, exists, included: !exists };
        }),
      );
    });
  }

  const chosen = candidates?.filter((c) => c.included) ?? [];

  function save() {
    startTransition(async () => {
      const result = await importGoals(chosen.map((c) => c.goal));
      setState(result);
      if (result.ok) setCandidates(null);
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={fileRef}
        type="file"
        accept=".xlsx"
        className="sr-only"
        tabIndex={-1}
        aria-label={t("open")}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ""; // so picking the same file again works after fixing it
          if (file) load(file);
        }}
      />
      <Button type="button" variant="secondary" size="sm" disabled={isPending} onClick={() => fileRef.current?.click()}>
        <FileUp /> {t("open")}
      </Button>

      {failure && (
        <div role="alert" className="text-sm text-destructive">
          <p className="font-medium">{t(`errors.${failure.error}`)}</p>
          {failure.error === "badCells" && (
            <ul className="mt-1 list-disc pl-5 text-xs">
              {failure.problems.slice(0, SHOWN_PROBLEMS).map((p, i) => (
                <li key={i}>{t("problem", p)}</li>
              ))}
              {failure.problems.length > SHOWN_PROBLEMS && <li>{t("moreProblems", { count: failure.problems.length - SHOWN_PROBLEMS })}</li>}
            </ul>
          )}
        </div>
      )}

      {candidates && (
        <div className="flex flex-col gap-3 rounded-2xl bg-muted p-3">
          <p className="text-xs text-muted-foreground">{t("hint")}</p>
          <ul className="flex flex-col gap-1.5">
            {candidates.map(({ goal, included, exists }, index) => (
              <li key={index}>
                <label className="flex cursor-pointer items-start gap-2 rounded-xl bg-card px-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    className="mt-1 accent-primary"
                    checked={included}
                    onChange={() => setCandidates((all) => all?.map((c, i) => (i === index ? { ...c, included: !c.included } : c)) ?? null)}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold break-words">{goal.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {t("summary", { target: formatVnd(goal.target), milestones: goal.milestones.length, entries: goal.entries.length })}
                    </span>
                    {exists && <span className="block text-xs font-semibold text-destructive">{t("exists")}</span>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <Button type="button" size="sm" disabled={isPending || chosen.length === 0} onClick={save}>
              {isPending ? t("saving") : t("submit", { count: chosen.length })}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setCandidates(null)}>
              {t("cancel")}
            </Button>
          </div>
        </div>
      )}
      <FormMessage state={state} success={t("done")} />
    </div>
  );
}
