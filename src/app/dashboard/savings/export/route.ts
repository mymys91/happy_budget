import { getLocale } from "next-intl/server";
import { NextResponse } from "next/server";

import { todayIso } from "@/lib/budget/month";
import { loadSavings } from "@/lib/savings/queries";
import { buildSavingsFile } from "@/lib/savings/transfer";

/**
 * Downloads the user's savings goals as Excel, in the format the Savings page can import.
 * The middleware only lets signed-in users in, and Row Level Security limits the rows to theirs.
 */
export async function GET() {
  const { goals, entries } = await loadSavings();
  const file = await buildSavingsFile(goals, entries, (await getLocale()) === "en" ? "en" : "vi");
  return new NextResponse(file, {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="happybudget-savings-${todayIso()}.xlsx"`,
      "cache-control": "no-store",
    },
  });
}
