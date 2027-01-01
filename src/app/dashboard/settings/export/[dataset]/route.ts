import { NextResponse } from "next/server";
import { getTranslations } from "next-intl/server";

import { asPreset } from "@/lib/budget/categories";
import { toCsv, type CsvValue } from "@/lib/export/csv";
import { companyLabel } from "@/lib/invest/sources";
import { createClient } from "@/lib/supabase/server";

/*
 * Downloads one kind of the user's data as CSV: /dashboard/settings/export/transactions etc.
 * The middleware only lets signed-in users reach /dashboard, and Row Level Security limits
 * every query below to their own rows.
 */

type Supabase = Awaited<ReturnType<typeof createClient>>;
/** Category name as the user sees it: their own name, or the built-in name in their language. */
type CategoryName = (c: { name: string | null; preset: string | null } | undefined) => string;
type Dataset = { header: string[]; load: (supabase: Supabase, categoryName: CategoryName) => Promise<CsvValue[][]> };

function must<T>(result: { data: T | null; error: { message: string } | null }, what: string): T {
  if (result.error || !result.data) throw new Error(`[export] loading ${what} failed: ${result.error?.message}`);
  return result.data;
}

const DATASETS: Record<string, Dataset> = {
  transactions: {
    header: ["date", "kind", "category", "amount_vnd", "note"],
    async load(supabase, categoryName) {
      const [tx, cats] = await Promise.all([
        supabase.from("transactions").select("occurred_on, amount, note, category_id").order("occurred_on"),
        supabase.from("categories").select("id, kind, name, preset"),
      ]);
      const byId = new Map(must(cats, "categories").map((c) => [c.id, c]));
      return must(tx, "transactions").map((t) => {
        const c = byId.get(t.category_id);
        return [t.occurred_on, c?.kind, categoryName(c), t.amount, t.note];
      });
    },
  },
  plans: {
    header: ["month", "kind", "category", "planned_vnd"],
    async load(supabase, categoryName) {
      const [plans, cats] = await Promise.all([
        supabase.from("monthly_plans").select("month, amount, category_id").order("month"),
        supabase.from("categories").select("id, kind, name, preset"),
      ]);
      const byId = new Map(must(cats, "categories").map((c) => [c.id, c]));
      return must(plans, "plans").map((p) => {
        const c = byId.get(p.category_id);
        return [p.month.slice(0, 7), c?.kind, categoryName(c), p.amount];
      });
    },
  },
  savings: {
    header: ["date", "goal", "goal_target_vnd", "amount_vnd", "expected_interest_vnd", "matures_on", "note"],
    async load(supabase) {
      const [entries, goals] = await Promise.all([
        supabase.from("savings_entries").select("occurred_on, amount, expected_interest, matures_on, note, goal_id").order("occurred_on"),
        supabase.from("savings_goals").select("id, name, target"),
      ]);
      const byId = new Map(must(goals, "goals").map((g) => [g.id, g]));
      return must(entries, "savings entries").map((e) => [e.occurred_on, byId.get(e.goal_id)?.name, byId.get(e.goal_id)?.target, e.amount, e.expected_interest, e.matures_on, e.note]);
    },
  },
  investments: {
    header: ["date", "asset", "name", "side", "quantity", "total_vnd", "note"],
    async load(supabase) {
      const trades = must(
        await supabase.from("investment_trades").select("occurred_on, asset, company, side, quantity, amount, note").order("occurred_on"),
        "trades",
      );
      return trades.map((t) => [t.occurred_on, t.asset, companyLabel(t.company), t.side, String(t.quantity), t.amount, t.note]);
    },
  },
};

export async function GET(_request: Request, { params }: { params: Promise<{ dataset: string }> }) {
  const { dataset } = await params;
  const spec = DATASETS[dataset];
  if (!spec) return NextResponse.json({ error: "unknown dataset" }, { status: 404 });

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "not signed in" }, { status: 401 });

  const t = await getTranslations("presets");
  const categoryName: CategoryName = (c) => {
    const preset = asPreset(c?.preset ?? null);
    return c?.name ?? (preset ? t(preset) : "");
  };
  const csv = toCsv(spec.header, await spec.load(supabase, categoryName));
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="happybudget-${dataset}-${date}.csv"`,
      "cache-control": "no-store",
    },
  });
}
