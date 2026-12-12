/** Rows as they come from Supabase (see supabase/migrations). Money is whole VND. */

export type CategoryKind = "income" | "expense";

export type Category = {
  id: string;
  kind: CategoryKind;
  preset: string | null;
  name: string | null;
  icon: string;
  color: string;
  sort_order: number;
  archived: boolean;
};

export type Transaction = {
  id: string;
  category_id: string;
  amount: number;
  occurred_on: string; // YYYY-MM-DD
  note: string | null;
};

export type MonthlyPlan = {
  category_id: string;
  amount: number;
};
