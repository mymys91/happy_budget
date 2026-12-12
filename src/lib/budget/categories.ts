import {
  Baby,
  Bike,
  BookOpen,
  Briefcase,
  Circle,
  Coins,
  Ellipsis,
  Gift,
  HeartPulse,
  House,
  Popcorn,
  Shirt,
  ShoppingBasket,
  Users,
  Utensils,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { monthRange, type MonthKey } from "./month";
import type { Category } from "./types";

/** Built-in categories. Must match seed_default_categories() in supabase/migrations. */
export const PRESETS = [
  "salary",
  "bonus",
  "otherIncome",
  "food",
  "market",
  "housing",
  "utilities",
  "transport",
  "kids",
  "health",
  "shopping",
  "entertainment",
  "family",
  "education",
  "otherExpense",
] as const;
export type Preset = (typeof PRESETS)[number];

export function asPreset(value: string | null): Preset | null {
  return value && (PRESETS as readonly string[]).includes(value) ? (value as Preset) : null;
}

/** Icons people can pick for a category. Keys are stored in categories.icon. */
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  briefcase: Briefcase,
  gift: Gift,
  coins: Coins,
  utensils: Utensils,
  "shopping-basket": ShoppingBasket,
  house: House,
  zap: Zap,
  bike: Bike,
  baby: Baby,
  "heart-pulse": HeartPulse,
  shirt: Shirt,
  popcorn: Popcorn,
  users: Users,
  "book-open": BookOpen,
  ellipsis: Ellipsis,
  circle: Circle,
};

export function categoryIcon(icon: string): LucideIcon {
  return CATEGORY_ICONS[icon] ?? Circle;
}

/** Soft background + text color pairs. Keys are stored in categories.color. */
export const CATEGORY_COLORS: Record<string, string> = {
  rose: "bg-[#fde2ec] text-[#b83a6c]",
  peach: "bg-[#fde7c8] text-[#8a4b12]",
  mint: "bg-[#d9f2e6] text-[#24624a]",
  sky: "bg-[#dcecfb] text-[#2b5f8f]",
  lilac: "bg-[#ece3fb] text-[#6040a0]",
  gray: "bg-[#eee8e5] text-[#6b5a62]",
};

export function categoryColor(color: string): string {
  return CATEGORY_COLORS[color] ?? CATEGORY_COLORS.gray;
}

const byOrder = (a: Category, b: Category) => a.sort_order - b.sort_order;

/** Categories people can pick for new entries: not hidden, not deleted. In display order. */
export function activeOfKind(categories: Category[], kind: Category["kind"]): Category[] {
  return categories.filter((c) => c.kind === kind && !c.archived && !c.deleted_from).sort(byOrder);
}

/** A deleted category still exists in the months before it was deleted. */
export function existsInMonth(category: Category, month: MonthKey): boolean {
  return !category.deleted_from || monthRange(month).start < category.deleted_from;
}

/**
 * Rows on the plan page for one month: active categories, plus any category that
 * already has a plan that month (hidden later, or deleted after that month).
 */
export function plannableOfKind(
  categories: Category[],
  kind: Category["kind"],
  month: MonthKey,
  plannedIds: ReadonlySet<string>,
): Category[] {
  return categories
    .filter((c) => c.kind === kind && existsInMonth(c, month) && ((!c.archived && !c.deleted_from) || plannedIds.has(c.id)))
    .sort(byOrder);
}
