import { CATEGORY_COLORS } from "@/lib/budget/categories";
import { MAX_AMOUNT, parseVndInput } from "@/lib/budget/money";

import { GOAL_ICONS } from "./icons";
import { MAX_MILESTONES, milestonesTotal, type Milestone } from "./milestones";
import type { SavingsEntry, SavingsGoal } from "./progress";

/**
 * Savings goals as an Excel file with three sheets: goals, milestones and entries.
 * Rows belong to a goal through its code (1, 2, 3…). Column titles are written in the user's
 * language and read in either one, in any order, so the file can be edited in Excel and imported.
 */

export type ImportEntry = Pick<SavingsEntry, "amount" | "expected_interest" | "occurred_on" | "matures_on" | "note">;
export type ImportGoal = Omit<SavingsGoal, "id"> & { entries: ImportEntry[] };

const SHEETS = {
  goals: { vi: "Mục tiêu", en: "Goals" },
  milestones: { vi: "Cột mốc", en: "Milestones" },
  entries: { vi: "Khoản tiền", en: "Entries" },
} as const;
export type SheetKey = keyof typeof SHEETS;

const COLUMNS = {
  code: { vi: "Mã mục tiêu", en: "Goal code" },
  goalName: { vi: "Tên mục tiêu", en: "Goal name" },
  target: { vi: "Số tiền cần đạt", en: "Target amount" },
  startedOn: { vi: "Ngày bắt đầu", en: "Start date" },
  deadline: { vi: "Hạn hoàn thành", en: "Target date" },
  icon: { vi: "Biểu tượng", en: "Icon" },
  color: { vi: "Màu", en: "Color" },
  archived: { vi: "Đã ẩn", en: "Hidden" },
  milestoneName: { vi: "Tên cột mốc", en: "Milestone name" },
  amount: { vi: "Số tiền", en: "Amount" },
  date: { vi: "Ngày", en: "Date" },
  expectedInterest: { vi: "Lãi dự kiến", en: "Expected interest" },
  maturesOn: { vi: "Ngày đáo hạn", en: "Maturity date" },
  note: { vi: "Ghi chú", en: "Note" },
} as const;
type ColumnKey = keyof typeof COLUMNS;

type Language = "vi" | "en";
type Cell = string | number | null;

const SHEET_COLUMNS: Record<SheetKey, ColumnKey[]> = {
  goals: ["code", "goalName", "target", "startedOn", "deadline", "icon", "color", "archived"],
  milestones: ["code", "goalName", "milestoneName", "amount", "deadline"],
  entries: ["code", "goalName", "date", "amount", "expectedInterest", "maturesOn", "note"],
};

export async function buildSavingsFile(goals: SavingsGoal[], entries: SavingsEntry[], language: Language): Promise<ArrayBuffer> {
  const XLSX = await import("@e965/xlsx");
  const rows: Record<SheetKey, Cell[][]> = { goals: [], milestones: [], entries: [] };
  goals.forEach((g, index) => {
    const code = index + 1;
    rows.goals.push([code, g.name, g.target, g.started_on, g.deadline, g.icon, g.color, g.archived ? "x" : null]);
    for (const m of g.milestones) rows.milestones.push([code, g.name, m.name, m.amount, m.deadline]);
    for (const e of entries.filter((entry) => entry.goal_id === g.id)) {
      rows.entries.push([code, g.name, e.occurred_on, e.amount, e.expected_interest || null, e.matures_on, e.note]);
    }
  });

  const book = XLSX.utils.book_new();
  for (const key of Object.keys(SHEETS) as SheetKey[]) {
    const header = SHEET_COLUMNS[key].map((column) => COLUMNS[column][language]);
    const sheet = XLSX.utils.aoa_to_sheet([header, ...rows[key]]);
    sheet["!cols"] = header.map((title) => ({ wch: Math.max(title.length + 2, 16) }));
    XLSX.utils.book_append_sheet(book, sheet, SHEETS[key][language]);
  }
  return XLSX.write(book, { type: "array", bookType: "xlsx" });
}

/** A cell that could not be used. `row` is the row number Excel shows. */
export type ImportProblem = { sheet: string; row: number; column: string };
export type ParsedSavingsFile =
  | { ok: true; goals: ImportGoal[] }
  | { ok: false; error: "unreadable" | "notSavingsFile" | "noGoals" }
  | { ok: false; error: "badCells"; problems: ImportProblem[] };

type Row = { number: number; cells: Partial<Record<ColumnKey, unknown>> };

export async function parseSavingsFile(data: ArrayBuffer): Promise<ParsedSavingsFile> {
  const XLSX = await import("@e965/xlsx");
  const sheets: Partial<Record<SheetKey, { name: string; rows: Row[] }>> = {};
  try {
    const book = XLSX.read(data, { type: "array" });
    for (const key of Object.keys(SHEETS) as SheetKey[]) {
      const name = book.SheetNames.find((n) => matches(n, SHEETS[key]));
      if (!name) continue;
      const table = XLSX.utils.sheet_to_json<unknown[]>(book.Sheets[name], { header: 1, raw: true, defval: null, blankrows: true });
      sheets[key] = { name, rows: readRows(table, SHEET_COLUMNS[key]) };
    }
  } catch (error) {
    console.error("[savings import] could not read file", error);
    return { ok: false, error: "unreadable" };
  }
  if (!sheets.goals) return { ok: false, error: "notSavingsFile" };

  const problems: ImportProblem[] = [];
  /** Reads one cell, noting a problem when `read` gives undefined (= not usable). */
  function cell<T>(sheet: string, row: Row, column: ColumnKey, read: (value: unknown) => T | undefined): T {
    const value = read(row.cells[column]);
    if (value === undefined) problems.push({ sheet, row: row.number, column: columnTitle(column, sheet) });
    return value as T;
  }

  const byCode = new Map<string, ImportGoal>();
  for (const row of sheets.goals.rows) {
    const sheet = sheets.goals.name;
    const code = cell(sheet, row, "code", (v) => (text(v) && !byCode.has(text(v)) ? text(v) : undefined));
    const started_on = cell(sheet, row, "startedOn", isoDate);
    const icon = text(row.cells.icon);
    const color = text(row.cells.color);
    byCode.set(code, {
      name: cell(sheet, row, "goalName", (v) => limited(v, 60) || undefined),
      // Checked below: with milestones the target is their sum and this cell is ignored.
      target: positiveMoney(row.cells.target) ?? 0,
      started_on,
      deadline: cell(sheet, row, "deadline", (v) => optional(v, (d) => after(isoDate(d), started_on))),
      icon: icon in GOAL_ICONS ? icon : Object.keys(GOAL_ICONS)[0],
      color: color in CATEGORY_COLORS ? color : "mint",
      archived: text(row.cells.archived) !== "",
      milestones: [],
      entries: [],
    });
  }

  for (const row of sheets.milestones?.rows ?? []) {
    const sheet = sheets.milestones!.name;
    const goal = cell(sheet, row, "code", (v) => byCode.get(text(v)));
    const milestone: Milestone = {
      name: cell(sheet, row, "milestoneName", (v) => limited(v, 60)),
      amount: cell(sheet, row, "amount", positiveMoney),
      deadline: cell(sheet, row, "deadline", (v) => optional(v, isoDate)),
    };
    goal?.milestones.push(milestone);
    if (goal && goal.milestones.length > MAX_MILESTONES) problems.push({ sheet, row: row.number, column: columnTitle("code", sheet) });
  }

  for (const row of sheets.entries?.rows ?? []) {
    const sheet = sheets.entries!.name;
    const goal = cell(sheet, row, "code", (v) => byCode.get(text(v)));
    const amount = cell(sheet, row, "amount", (v) => signedMoney(v) || undefined);
    const occurred_on = cell(sheet, row, "date", isoDate);
    const isDeposit = amount > 0;
    goal?.entries.push({
      amount,
      occurred_on,
      expected_interest: isDeposit ? cell(sheet, row, "expectedInterest", (v) => optional(v, nonNegativeMoney)) ?? 0 : 0,
      matures_on: isDeposit ? cell(sheet, row, "maturesOn", (v) => optional(v, (d) => after(isoDate(d), occurred_on))) : null,
      note: cell(sheet, row, "note", (v) => limited(v, 200)) || null,
    });
  }

  const goals = [...byCode.values()];
  goals.forEach((goal, index) => {
    if (goal.milestones.length > 0) goal.target = milestonesTotal(goal.milestones);
    if (!(goal.target > 0)) {
      const sheet = sheets.goals!.name;
      problems.push({ sheet, row: sheets.goals!.rows[index].number, column: columnTitle("target", sheet) });
    }
  });
  if (problems.length > 0) return { ok: false, error: "badCells", problems };
  if (goals.length === 0) return { ok: false, error: "noGoals" };
  return { ok: true, goals };
}

// ---------------------------------------------------------------------------
// Finding sheets and columns
// ---------------------------------------------------------------------------

function normalize(value: unknown): string {
  return text(value).normalize("NFC").toLowerCase();
}

function matches(value: unknown, names: { vi: string; en: string }): boolean {
  return [names.vi, names.en].some((name) => normalize(name) === normalize(value));
}

/** The column's title in the language of the sheet it is on. */
function columnTitle(column: ColumnKey, sheet: string): string {
  const english = Object.values(SHEETS).some((names) => normalize(names.en) === normalize(sheet));
  return COLUMNS[column][english ? "en" : "vi"];
}

function readRows([header = [], ...body]: unknown[][], columns: ColumnKey[]): Row[] {
  const position = columns.map((column) => [column, header.findIndex((title) => matches(title, COLUMNS[column]))] as const);
  return body
    .map((cells, index) => ({
      number: index + 2, // row 1 is the header
      cells: Object.fromEntries(position.map(([column, at]) => [column, at === -1 ? null : cells[at]])),
    }))
    .filter((row) => Object.values(row.cells).some((value) => text(value) !== ""));
}

// ---------------------------------------------------------------------------
// Reading cells. Each returns undefined when the value is not usable.
// ---------------------------------------------------------------------------

function text(value: unknown): string {
  return value === null || value === undefined ? "" : String(value).trim();
}

function limited(value: unknown, max: number): string | undefined {
  const s = text(value);
  return s.length <= max ? s : undefined;
}

/** Empty cells become null, others go through `read`. */
function optional<T>(value: unknown, read: (value: unknown) => T | undefined): T | null | undefined {
  return text(value) === "" ? null : read(value);
}

function signedMoney(value: unknown): number | undefined {
  if (typeof value === "number") return Number.isInteger(value) && Math.abs(value) <= MAX_AMOUNT ? value : undefined;
  const s = text(value);
  // "1.500.000", "1,500,000 đ", "-500000". Anything else (like "1.5tr") is refused, not guessed.
  if (!/^[-−]?\s*(\d+|\d{1,3}([.,\s]\d{3})+)\s*(₫|đ|vnd)?$/i.test(s)) return undefined;
  const amount = parseVndInput(s);
  return amount === null ? undefined : /^[-−]/.test(s) ? -amount : amount;
}

function positiveMoney(value: unknown): number | undefined {
  const amount = signedMoney(value);
  return amount !== undefined && amount > 0 ? amount : undefined;
}

function nonNegativeMoney(value: unknown): number | undefined {
  const amount = signedMoney(value);
  return amount !== undefined && amount >= 0 ? amount : undefined;
}

/** "2026-12-31", "31/12/2026" (day first) or an Excel date cell. */
function isoDate(value: unknown): string | undefined {
  if (typeof value === "number") {
    // Excel counts days from 30 Dec 1899.
    return value > 0 && value < 200_000 ? new Date(Date.UTC(1899, 11, 30) + Math.floor(value) * 86_400_000).toISOString().slice(0, 10) : undefined;
  }
  const s = text(value);
  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const dayFirst = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  const parts = iso ? [iso[1], iso[2], iso[3]] : dayFirst ? [dayFirst[3], dayFirst[2], dayFirst[1]] : null;
  if (!parts) return undefined;
  const result = `${parts[0]}-${parts[1].padStart(2, "0")}-${parts[2].padStart(2, "0")}`;
  const date = new Date(`${result}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(result) ? result : undefined; // refuses 31/02
}

function after(date: string | undefined, start: string | undefined): string | undefined {
  return date && (!start || date > start) ? date : undefined;
}
