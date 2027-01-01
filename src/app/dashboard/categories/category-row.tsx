"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Eye, EyeOff, Pencil } from "lucide-react";

import { deleteCategory, setCategoryArchived, updateCategory } from "@/app/dashboard/actions";
import { CategoryIcon, useCategoryLabel } from "@/components/budget/category-badge";
import { ConfirmActionButton } from "@/components/budget/confirm-action-button";
import { FormMessage } from "@/components/budget/form-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionState } from "@/lib/action-helpers";
import type { Category } from "@/lib/budget/types";
import { useActionTransition } from "@/lib/use-server-action";
import { cn } from "@/lib/utils";

import { CategoryStylePicker } from "./style-picker";

export function CategoryRow({ category }: { category: Category }) {
  const t = useTranslations("categories");
  const label = useCategoryLabel();
  const [editing, setEditing] = useState(false);
  const [state, setState] = useState<ActionState>({});
  const [isPending, startTransition] = useActionTransition();
  const currentLabel = label(category);

  function save(form: HTMLFormElement) {
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    startTransition(async () => {
      const result = await updateCategory({
        id: category.id,
        // Unchanged name: keep it as is, so built-in names still switch language.
        name: name === currentLabel ? null : name,
        icon: String(data.get("icon")),
        color: String(data.get("color")),
      });
      setState(result);
      if (result.ok) setEditing(false);
    });
  }

  return (
    <li className="py-2.5">
      <div className={cn("flex items-center gap-2", category.archived && "opacity-50")}>
        <CategoryIcon category={category} />
        <span className="ml-1 min-w-0 flex-1 truncate text-sm font-semibold">
          {currentLabel}
          {category.archived && <span className="ml-2 text-xs font-normal text-muted-foreground">({t("hidden")})</span>}
        </span>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="size-8"
          onClick={() => setEditing((v) => !v)}
          aria-label={t("rename")}
          title={t("rename")}
          aria-expanded={editing}
        >
          <Pencil />
        </Button>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="size-8"
          disabled={isPending}
          onClick={() => startTransition(async () => void (await setCategoryArchived(category.id, !category.archived)))}
          aria-label={category.archived ? t("show") : t("hide")}
          title={category.archived ? t("show") : t("hide")}
        >
          {category.archived ? <Eye /> : <EyeOff />}
        </Button>
        <ConfirmActionButton
          icon="trash"
          label={t("delete")}
          confirmText={t("confirmDelete", { name: currentLabel })}
          action={async () => setState(await deleteCategory(category.id))}
        />
      </div>

      {!editing && state.error && (
        <div className="mt-2">
          <FormMessage state={state} />
        </div>
      )}

      {editing && (
        <form
          className="mt-3 flex flex-col gap-4 rounded-2xl bg-muted/60 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            save(e.currentTarget);
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor={`name-${category.id}`}>{t("name")}</Label>
            <Input id={`name-${category.id}`} name="name" defaultValue={currentLabel} maxLength={60} required autoFocus />
          </div>
          <CategoryStylePicker icon={category.icon} color={category.color} />
          <FormMessage state={state} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? t("saving") : t("save")}
            </Button>
          </div>
        </form>
      )}
    </li>
  );
}
