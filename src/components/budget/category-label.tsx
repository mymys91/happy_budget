"use client";

import type { Category } from "@/lib/budget/types";

import { useCategoryLabel } from "./category-badge";

/** Category name in the user's language. Client component so server pages can use it inline. */
export function CategoryLabel({ category, className }: { category: Pick<Category, "name" | "preset">; className?: string }) {
  const label = useCategoryLabel();
  return <span className={className}>{label(category)}</span>;
}
