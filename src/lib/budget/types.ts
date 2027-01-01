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
  /** First month (YYYY-MM-01) the category is deleted from, or null. Older months still show it. */
  deleted_from: string | null;
};

export type Transaction = {
  id: string;
  category_id: string;
  amount: number;
  occurred_on: string; // YYYY-MM-DD
  note: string | null;
  /** Shared by every month of one installment expense; null for a normal entry. */
  installment_id: string | null;
  installment_no: number | null;
  installment_count: number | null;
};

export type MonthlyPlan = {
  category_id: string;
  amount: number;
};
