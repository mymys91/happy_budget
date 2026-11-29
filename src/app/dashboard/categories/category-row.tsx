"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Check, Eye, EyeOff, Pencil, X } from "lucide-react";

import { renameCategory, setCategoryArchived } from "@/app/dashboard/actions";
import { CategoryIcon, useCategoryLabel } from "@/components/budget/category-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Category } from "@/lib/budget/types";
import { cn } from "@/lib/utils";

export function CategoryRow({ category }: { category: Category }) {
  const t = useTranslations("categories");
  const label = useCategoryLabel();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(label(category));
  const [isPending, startTransition] = useTransition();

  function save() {
    startTransition(async () => {
      const result = await renameCategory(category.id, name);
      if (result.ok) setEditing(false);
    });
  }

  return (
    <li className={cn("flex items-center gap-3 py-2.5", category.archived && "opacity-50")}>
      <CategoryIcon category={category} />
      {editing ? (
        <form
          className="flex flex-1 items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoFocus aria-label={t("name")} />
          <Button type="submit" size="icon" variant="ghost" disabled={isPending} aria-label={t("save")}>
            <Check />
          </Button>
          <Button type="button" size="icon" variant="ghost" onClick={() => setEditing(false)} aria-label={t("cancel")}>
            <X />
          </Button>
        </form>
      ) : (
        <>
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">
            {label(category)}
            {category.archived && <span className="ml-2 text-xs font-normal text-muted-foreground">({t("hidden")})</span>}
          </span>
          <Button type="button" size="icon" variant="ghost" onClick={() => setEditing(true)} aria-label={t("rename")}>
            <Pencil />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            disabled={isPending}
            onClick={() => startTransition(async () => void (await setCategoryArchived(category.id, !category.archived)))}
            aria-label={category.archived ? t("show") : t("hide")}
            title={category.archived ? t("show") : t("hide")}
          >
            {category.archived ? <Eye /> : <EyeOff />}
          </Button>
        </>
      )}
    </li>
  );
}
