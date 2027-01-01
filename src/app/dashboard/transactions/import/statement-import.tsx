"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { FileUp } from "lucide-react";

import { useCategoryLabel } from "@/components/budget/category-badge";
import { FormMessage } from "@/components/budget/form-message";
import { MoneyInput } from "@/components/budget/money-input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatVnd } from "@/lib/budget/money";
import { monthKeyOf } from "@/lib/budget/month";
import type { Category } from "@/lib/budget/types";
import { ACCEPTED_FILES, readStatementFile, type ReadResult } from "@/lib/import/read-file";
import { expenseKey, parseStatement, type StatementRow } from "@/lib/import/statement";
import { useActionTransition } from "@/lib/use-server-action";
import { cn } from "@/lib/utils";

import { existingExpenseKeys, importExpenses } from "./actions";

const selectClass =
  "h-11 w-full rounded-xl border border-border bg-card px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm";

type PreviewRow = StatementRow & {
  id: number;
  included: boolean;
  duplicate: boolean;
  categoryId: string;
};

type ReadError = Extract<ReadResult, { ok: false }>["error"] | "nothingFound";

/** Pick a file -> check rows in a preview -> save the ticked ones as expenses. */
export function StatementImport({ categories, startDay }: { categories: Category[]; startDay: number }) {
  const t = useTranslations("statementImport");
  const label = useCategoryLabel();
  const defaultCategory = (categories.find((c) => c.preset === "otherExpense") ?? categories[0])?.id ?? "";

  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [readError, setReadError] = useState<ReadError | null>(null);
  const [rows, setRows] = useState<PreviewRow[] | null>(null);
  const [bulkCategory, setBulkCategory] = useState(defaultCategory);
  const [saved, setSaved] = useState<{ count: number; month: string } | null>(null);
  const [saveError, setSaveError] = useState<Parameters<typeof FormMessage>[0]["state"]>({});
  const [isReading, startReading] = useActionTransition();
  const [isSaving, startSaving] = useActionTransition();

  function load(picked: File, pdfPassword?: string) {
    setFile(picked);
    setReadError(null);
    setRows(null);
    setSaved(null);
    setSaveError({});
    startReading(async () => {
      const result = await readStatementFile(picked, pdfPassword);
      if (!result.ok) {
        setReadError(result.error);
        return;
      }
      const parsed = result.tables.flatMap((table) => parseStatement(table, { plainNumbers: result.plainNumbers }));
      if (parsed.length === 0) {
        setReadError("nothingFound");
        return;
      }
      setRows(await toPreview(parsed, defaultCategory));
    });
  }

  const update = (id: number, change: Partial<PreviewRow>) =>
    setRows((current) => current?.map((row) => (row.id === id ? { ...row, ...change } : row)) ?? null);

  const setAll = (included: boolean) =>
    setRows((current) => current?.map((row) => ({ ...row, included: included && !row.skip && !row.duplicate })) ?? null);

  const applyCategory = () =>
    setRows((current) => current?.map((row) => (row.included ? { ...row, categoryId: bulkCategory } : row)) ?? null);

  const chosen = rows?.filter((row) => row.included && row.amount > 0) ?? [];
  const total = chosen.reduce((sum, row) => sum + row.amount, 0);

  function save() {
    setSaveError({});
    startSaving(async () => {
      const result = await importExpenses(
        chosen.map((row) => ({ categoryId: row.categoryId, amount: row.amount, occurredOn: row.date, note: row.description })),
      );
      if (!result.ok) {
        setSaveError(result);
        return;
      }
      const latest = chosen.map((row) => row.date).sort().at(-1)!;
      setSaved({ count: result.count ?? chosen.length, month: monthKeyOf(latest, startDay) });
      setRows(null);
      setFile(null);
    });
  }

  if (categories.length === 0) {
    return <p className="rounded-2xl bg-muted p-6 text-center text-sm text-muted-foreground">{t("noCategories")}</p>;
  }

  return (
    <div className="flex flex-col gap-6">
      {saved && (
        <Card>
          <CardContent className="flex flex-col items-start gap-3 pt-6">
            <p role="status" className="font-semibold text-secondary-foreground">
              {t("saved", { count: saved.count })}
            </p>
            <Button asChild>
              <Link href={`/dashboard/transactions?month=${saved.month}`}>{t("viewMonth")}</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{saved ? t("another") : t("pickTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">{t("pickHint")}</p>
          <label className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/90">
            <FileUp className="size-4" />
            {file ? file.name : t("chooseFile")}
            <input
              type="file"
              accept={ACCEPTED_FILES}
              className="sr-only"
              onChange={(e) => {
                const picked = e.target.files?.[0];
                e.target.value = ""; // so picking the same file again still triggers a read
                if (picked) {
                  setPassword("");
                  load(picked);
                }
              }}
            />
          </label>

          {isReading && <p className="text-sm text-muted-foreground">{t("reading")}</p>}

          {file && (readError === "passwordNeeded" || readError === "wrongPassword") && (
            <form
              className="flex flex-col gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                load(file, password);
              }}
            >
              <Label htmlFor="pdfPassword">{t("passwordLabel")}</Label>
              <div className="flex gap-2">
                <Input
                  id="pdfPassword"
                  type="password"
                  autoComplete="off"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="max-w-xs"
                />
                <Button type="submit" disabled={!password || isReading}>
                  {t("openPdf")}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">{t("passwordHint")}</p>
            </form>
          )}

          {readError && readError !== "passwordNeeded" && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {t(`errors.${readError}`)}
            </p>
          )}
        </CardContent>
      </Card>

      {rows && file && (
        <Card>
          <CardHeader>
            <CardTitle>{t("reviewTitle")}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">{t("found", { total: rows.length, file: file.name })}</p>

            <div className="flex flex-col gap-3 rounded-2xl bg-muted p-3 sm:flex-row sm:items-end">
              <div className="flex flex-1 flex-col gap-2">
                <Label htmlFor="bulkCategory">{t("applyCategory")}</Label>
                <select id="bulkCategory" value={bulkCategory} onChange={(e) => setBulkCategory(e.target.value)} className={selectClass}>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {label(c)}
                    </option>
                  ))}
                </select>
              </div>
              <Button type="button" variant="outline" onClick={applyCategory}>
                {t("apply")}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setAll(true)}>
                {t("selectAll")}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setAll(false)}>
                {t("selectNone")}
              </Button>
            </div>

            <ul className="flex flex-col divide-y divide-border">
              {rows.map((row) => (
                <li
                  key={row.id}
                  className={cn(
                    "grid grid-cols-[auto_1fr_1fr] items-center gap-x-3 gap-y-2 py-3 md:grid-cols-[auto_6.5rem_1fr_9rem_11rem]",
                    !row.included && "opacity-60",
                  )}
                >
                  <input
                    type="checkbox"
                    aria-label={t("include")}
                    checked={row.included}
                    onChange={(e) => update(row.id, { included: e.target.checked })}
                    className="size-5 cursor-pointer accent-primary"
                  />
                  <Input
                    type="date"
                    aria-label={t("date")}
                    value={row.date}
                    onChange={(e) => e.target.value && update(row.id, { date: e.target.value })}
                    className="col-span-2 px-2 md:col-span-1"
                  />
                  <div className="col-span-full flex min-w-0 flex-col gap-1 md:col-span-1">
                    <Input
                      aria-label={t("note")}
                      value={row.description}
                      maxLength={200}
                      onChange={(e) => update(row.id, { description: e.target.value })}
                    />
                    {row.skip && <span className="text-xs font-medium text-destructive">{t(`skip.${row.skip}`)}</span>}
                    {!row.skip && row.duplicate && <span className="text-xs font-medium text-primary">{t("duplicate")}</span>}
                  </div>
                  <div className="col-start-2 md:col-start-auto">
                    <MoneyInput
                      aria-label={t("amount")}
                      defaultValue={row.amount}
                      onValueChange={(amount) => update(row.id, { amount })}
                    />
                  </div>
                  <select
                    aria-label={t("category")}
                    value={row.categoryId}
                    onChange={(e) => update(row.id, { categoryId: e.target.value })}
                    className={selectClass}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {label(c)}
                      </option>
                    ))}
                  </select>
                </li>
              ))}
            </ul>

            <FormMessage state={saveError} />
            <Button type="button" size="lg" onClick={save} disabled={isSaving || chosen.length === 0}>
              {isSaving ? t("saving") : t("submit", { count: chosen.length, total: formatVnd(total) })}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

/** Card payments, refunds and rows that look already saved start unticked; the rest start ticked. */
async function toPreview(parsed: StatementRow[], categoryId: string): Promise<PreviewRow[]> {
  const dates = parsed.map((row) => row.date).sort();
  const existing = new Set(await existingExpenseKeys({ from: dates[0], to: dates.at(-1)! }));
  return parsed.map((row, id) => {
    const duplicate = existing.has(expenseKey(row.date, row.amount));
    return { ...row, id, duplicate, included: !row.skip && !duplicate, categoryId };
  });
}
