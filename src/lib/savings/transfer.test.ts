import * as XLSX from "@e965/xlsx";
import { describe, expect, it } from "vitest";

import { fillMilestones } from "./milestones";
import type { SavingsEntry, SavingsGoal } from "./progress";
import { buildSavingsFile, parseSavingsFile } from "./transfer";

const goal: SavingsGoal = {
  id: "g", name: "Quỹ nhà", target: 300_000_000, started_on: "2026-12-01", deadline: "2028-12-31", icon: "house", color: "sky", archived: false,
  milestones: [
    { name: "Cọc", amount: 100_000_000, deadline: "2027-06-30" },
    { name: "", amount: 200_000_000, deadline: null },
  ],
};
const entry: SavingsEntry = { id: "e", goal_id: "g", amount: 50_000_000, expected_interest: 1_500_000, occurred_on: "2026-12-05", matures_on: "2027-06-05", note: "Sổ 1", transaction_id: "t" };

describe("milestones", () => {
  it("fills in order and carries the surplus to the next one", () => {
    const filled = fillMilestones(goal.milestones, 120_000_000, "2027-07-01");
    expect(filled.map((m) => [m.status, m.filled, m.totalNeeded])).toEqual([
      ["done", 100_000_000, 100_000_000],
      ["current", 20_000_000, 300_000_000],
    ]);
    expect(filled[0].overdue).toBe(false);
  });

  it("handles negative savings and an unreached deadline", () => {
    const filled = fillMilestones(goal.milestones, -5, "2027-07-01");
    expect(filled.map((m) => [m.status, m.filled, m.overdue])).toEqual([["current", 0, true], ["next", 0, false]]);
  });
});

describe("savings file", () => {
  it.each(["vi", "en"] as const)("imports what it exported (%s)", async (language) => {
    const plain = { ...goal, id: "p", name: "Quỹ nhà", target: 5_000_000, deadline: null, milestones: [], archived: true };
    const out = { ...entry, id: "w", goal_id: "p", amount: -200_000, expected_interest: 0, matures_on: null, note: null };
    const result = await parseSavingsFile(await buildSavingsFile([goal, plain], [entry, out], language));
    const strip = ({ amount, expected_interest, occurred_on, matures_on, note }: SavingsEntry) => ({ amount, expected_interest, occurred_on, matures_on, note });
    const { id: _g, ...goalRow } = goal;
    const { id: _p, ...plainRow } = plain;
    void _g;
    void _p;
    expect(result).toEqual({ ok: true, goals: [{ ...goalRow, entries: [strip(entry)] }, { ...plainRow, entries: [strip(out)] }] });
  });

  function file(sheets: Record<string, unknown[][]>): ArrayBuffer {
    const book = XLSX.utils.book_new();
    for (const [name, rows] of Object.entries(sheets)) XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), name);
    return XLSX.write(book, { type: "array", bookType: "xlsx" });
  }

  it("reads typed amounts, day-first dates and Excel date cells", async () => {
    const result = await parseSavingsFile(
      file({
        "Mục tiêu": [["Tên mục tiêu", "Mã mục tiêu", "Số tiền cần đạt", "Ngày bắt đầu", "Hạn hoàn thành"], ["A", 1, "1.500.000 đ", "01/12/2026", 46752]],
      }),
    );
    expect(result).toMatchObject({ ok: true, goals: [{ target: 1_500_000, started_on: "2026-12-01", deadline: "2027-12-31" }] });
  });

  it("names the cells it cannot use", async () => {
    const result = await parseSavingsFile(
      file({
        "Mục tiêu": [["Mã mục tiêu", "Tên mục tiêu", "Số tiền cần đạt", "Ngày bắt đầu"], [1, "A", "1.5tr", "31/02/2027"]],
        "Khoản tiền": [["Mã mục tiêu", "Ngày", "Số tiền"], [9, "2027-01-01", 1000]],
      }),
    );
    expect(result).toEqual({
      ok: false,
      error: "badCells",
      problems: [
        { sheet: "Mục tiêu", row: 2, column: "Ngày bắt đầu" },
        { sheet: "Khoản tiền", row: 2, column: "Mã mục tiêu" },
        { sheet: "Mục tiêu", row: 2, column: "Số tiền cần đạt" },
      ],
    });
  });

  it("refuses other files", async () => {
    expect(await parseSavingsFile(file({ Sheet1: [["a"]] }))).toEqual({ ok: false, error: "notSavingsFile" });
  });
});
