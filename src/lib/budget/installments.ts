import { addInterval } from "@/lib/reminders/schedule";

/** An installment expense is saved as one transaction per month (see supabase/migrations/20270101200000_installments.sql). */
export const MIN_INSTALLMENT_MONTHS = 2;
export const MAX_INSTALLMENT_MONTHS = 120;

/** What to delete when removing one month of an installment expense. */
export const INSTALLMENT_DELETE_SCOPES = ["one", "onward", "all"] as const;
export type InstallmentDeleteScope = (typeof INSTALLMENT_DELETE_SCOPES)[number];

export type Installment = { no: number; amount: number; occurredOn: string };

/**
 * Splits a total into equal monthly expenses starting on `startOn`.
 * Amounts are whole VND; the last month takes the remainder, so they always add up to the total.
 * Dates keep the day of month, clamped in short months: 31 Jan, 28 Feb, 31 Mar…
 * Returns null when the total can't be split (bad month count, or less than 1 VND a month).
 */
export function splitInstallments(total: number, months: number, startOn: string): Installment[] | null {
  if (!Number.isInteger(months) || months < MIN_INSTALLMENT_MONTHS || months > MAX_INSTALLMENT_MONTHS) return null;
  const monthly = Math.floor(total / months);
  if (monthly < 1) return null;

  return Array.from({ length: months }, (_, i) => ({
    no: i + 1,
    amount: i === months - 1 ? total - monthly * (months - 1) : monthly,
    occurredOn: addInterval(startOn, i, "month"),
  }));
}
