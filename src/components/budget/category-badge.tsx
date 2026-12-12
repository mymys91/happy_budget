import { useTranslations } from "next-intl";

import { asPreset, categoryColor, categoryIcon } from "@/lib/budget/categories";
import type { Category } from "@/lib/budget/types";
import { cn } from "@/lib/utils";

/** The name shown for a category: the user's own name, or the translated built-in name. */
export function useCategoryLabel() {
  const t = useTranslations("presets");
  return (category: Pick<Category, "name" | "preset">) => {
    const preset = asPreset(category.preset);
    return category.name ?? (preset ? t(preset) : "?");
  };
}

export function CategoryIcon({ category, size = "md" }: { category: Pick<Category, "icon" | "color">; size?: "sm" | "md" }) {
  const Icon = categoryIcon(category.icon);
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-2xl",
        size === "sm" ? "size-8 [&_svg]:size-4" : "size-10 [&_svg]:size-5",
        categoryColor(category.color),
      )}
    >
      <Icon />
    </span>
  );
}
