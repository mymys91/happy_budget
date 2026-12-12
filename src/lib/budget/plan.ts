/** Share of planned income, in percent with one decimal (12.5 means 12.5%). Null when no income is planned. */
export function incomeShare(amount: number, plannedIncome: number): number | null {
  if (plannedIncome <= 0) return null;
  return Math.round((amount / plannedIncome) * 1000) / 10;
}
