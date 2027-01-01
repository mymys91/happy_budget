import { describe, expect, it } from "vitest";

import { splitInstallments } from "./installments";
import { monthKeyOf } from "./month";

describe("splitInstallments", () => {
  it("splits evenly over the start month and the following ones", () => {
    expect(splitInstallments(12_000_000, 3, "2026-12-15")).toEqual([
      { no: 1, amount: 4_000_000, occurredOn: "2026-12-15" },
      { no: 2, amount: 4_000_000, occurredOn: "2027-01-15" },
      { no: 3, amount: 4_000_000, occurredOn: "2027-02-15" },
    ]);
  });

  it("puts the remainder in the last month so the total is exact", () => {
    expect(splitInstallments(10_000_000, 3, "2027-01-01")?.map((i) => i.amount)).toEqual([3_333_333, 3_333_333, 3_333_334]);
  });

  it("gives every budget month exactly one payment, also with short months and a payday start", () => {
    for (const startDay of [1, 19, 28]) {
      for (const startOn of ["2027-01-31", "2027-01-28", "2027-01-05"]) {
        const months = splitInstallments(12_000_000, 12, startOn)!.map((i) => monthKeyOf(i.occurredOn, startDay));
        expect(new Set(months).size).toBe(12);
      }
    }
  });

  it("rejects month counts and totals that can't be split", () => {
    for (const months of [0, 1, 2.5, 121, NaN]) expect(splitInstallments(1_000_000, months, "2027-01-01")).toBeNull();
    expect(splitInstallments(5, 6, "2027-01-01")).toBeNull();
  });
});
