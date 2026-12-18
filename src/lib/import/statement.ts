/**
 * Turns a credit card statement into expense rows.
 *
 * Every file type (PDF, Excel, CSV) is first read into rows of text cells (see ./read-file.ts),
 * so this file only deals with `string[][]` and has no browser or library code: easy to test.
 *
 * Bank formats differ. In spreadsheets we look for a header row ("Ngày giao dịch", "Số tiền", "Ghi nợ"...)
 * and read the columns it names. In PDFs, or without a header, we read each row as: first date,
 * last amount, and the text in between. Either way the person checks every row in a preview before anything is saved.
 */

export type SkipReason = "payment" | "credit";

export type StatementRow = {
  /** YYYY-MM-DD */
  date: string;
  description: string;
  /** Whole VND, always positive. */
  amount: number;
  /** Why this row is not an expense (card payment, refund...), or null for a normal purchase. */
  skip: SkipReason | null;
};

/** Same day and amount: how the preview spots expenses that are already saved. */
export function expenseKey(date: string, amount: number): string {
  return `${date}|${amount}`;
}

export type ParseOptions = {
  /**
   * Spreadsheets give plain numbers ("1500000"); PDFs give text where plain digits are often
   * reference or card numbers. So PDFs only accept amounts written with separators ("1.500.000").
   */
  plainNumbers: boolean;
  /** Year for dates written without one ("15/11"). Defaults to the most common year in the file. */
  fallbackYear?: number;
};

// ---------------------------------------------------------------------------
// Text helpers
// ---------------------------------------------------------------------------

/** Lowercase, no accents, single spaces: "Ngày Giao Dịch" -> "ngay giao dich". */
export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

const hasAny = (text: string, words: readonly string[]) => words.some((w) => text.includes(w));

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

const ISO_DATE = /\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/;
const DMY_DATE = /\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})\b/;
const DM_DATE = /^(\d{1,2})[-/.](\d{1,2})$/;

function isoOf(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * Reads a date cell. Vietnamese banks write day first ("15/11/2026"); when the first number
 * can't be a day-first date (second part > 12) we read it month first.
 * A bare "15/11" uses `fallbackYear`.
 */
export function parseDate(text: string, fallbackYear?: number): string | null {
  const value = text.trim();
  const iso = value.match(ISO_DATE);
  if (iso) return isoOf(Number(iso[1]), Number(iso[2]), Number(iso[3]));

  const dmy = value.match(DMY_DATE);
  if (dmy) {
    let [a, b] = [Number(dmy[1]), Number(dmy[2])];
    const year = dmy[3].length === 2 ? 2000 + Number(dmy[3]) : Number(dmy[3]);
    if (b > 12 && a <= 12) [a, b] = [b, a];
    return isoOf(year, b, a);
  }

  const dm = value.match(DM_DATE);
  if (dm && fallbackYear) return isoOf(fallbackYear, Number(dm[2]), Number(dm[1]));
  return null;
}

// ---------------------------------------------------------------------------
// Amounts
// ---------------------------------------------------------------------------

export type ParsedAmount = { amount: number; negative: boolean };

const GROUPED = /^\d{1,3}(?:([.,\s])\d{3})*(?:[.,]\d{1,2})?$/;
const PLAIN = /^\d+(?:[.,]\d{1,2})?$/;

/**
 * Reads a money cell: "1.500.000", "1,500,000.00", "1 500 000 VND", "-500,000", "(500.000)", "500.000 CR".
 * VND has no cents, so decimals are rounded away. Returns null for anything that isn't one amount.
 */
export function parseAmount(text: string, plainNumbers: boolean): ParsedAmount | null {
  let value = text.trim().replace(/\u00a0/g, " ");
  let negative = false;

  if (/^\(.*\)$/.test(value)) {
    negative = true;
    value = value.slice(1, -1).trim();
  }
  value = value.replace(/\s*(vnd|vnđ|đ|₫|d)$/i, "").trim();
  if (/\s*cr$/i.test(value)) {
    negative = true;
    value = value.replace(/\s*cr$/i, "");
  }
  value = value.replace(/\s*dr$/i, "");
  if (/^[-−]/.test(value)) {
    negative = true;
    value = value.slice(1).trim();
  }
  if (value.startsWith("+")) value = value.slice(1).trim();

  const grouped = value.match(GROUPED);
  const looksGrouped = grouped !== null && grouped[1] !== undefined;
  if (!looksGrouped && !(plainNumbers && PLAIN.test(value))) return null;

  // The last separator is a decimal point only when 1-2 digits follow it ("12,50"); otherwise it groups thousands.
  const decimal = value.match(/[.,](\d{1,2})$/);
  const whole = (decimal ? value.slice(0, -decimal[0].length) : value).replace(/[.,\s]/g, "");
  const amount = Math.round(Number(whole) + (decimal ? Number(`0.${decimal[1]}`) : 0));
  if (!Number.isSafeInteger(amount) || amount <= 0) return null;
  return { amount, negative };
}

// ---------------------------------------------------------------------------
// What a row is
// ---------------------------------------------------------------------------

/** Paying off the card. Plain "thanh toan" is not enough: shops write "Thanh toan tai SHOPEE". */
const PAYMENT_WORDS = [
  "thanh toan the",
  "thanh toan du no",
  "thanh toan no",
  "thanh toan sao ke",
  "tt the",
  "tt du no",
  "tt no the",
  "tra no",
  "payment received",
  "payment - thank",
  "payment thank",
  "card payment",
  "repayment",
  "autopay",
  "auto debit payment",
  "trich no tu dong",
  "pmt napas", // Sacombank: transfer from another bank to pay the card
];

/** Money coming back to the card: also not spending. */
const CREDIT_WORDS = ["hoan tien", "hoan tra", "refund", "cashback", "cash back", "reversal", "dao giao dich", "huy giao dich"];

/** Statement lines that are totals or balances, not transactions. */
const SUMMARY_WORDS = [
  "du no ky truoc",
  "du no cuoi ky",
  "du no hien tai",
  "previous balance",
  "opening balance",
  "closing balance",
  "new balance",
  "tong cong",
  "tong so tien",
  "total",
  "so du",
];

export function skipReason(description: string, isCredit: boolean): SkipReason | null {
  const text = normalize(description);
  if (hasAny(text, PAYMENT_WORDS)) return "payment";
  if (isCredit || hasAny(text, CREDIT_WORDS)) return "credit";
  return null;
}

function isSummary(description: string): boolean {
  return hasAny(normalize(description), SUMMARY_WORDS);
}

// ---------------------------------------------------------------------------
// Header detection
// ---------------------------------------------------------------------------

type Columns = {
  date: number;
  description: number;
  /** Single signed amount column, when there are no separate debit/credit columns. */
  amount: number;
  debit: number;
  credit: number;
};

const DATE_HEADERS = ["ngay", "date"];
const DATE_PREFERRED = ["giao dich", "transaction", "trans"];
const DESCRIPTION_HEADERS = ["noi dung", "mo ta", "chi tiet", "dien giai", "description", "details", "merchant", "dia diem", "ten giao dich"];
const DEBIT_HEADERS = ["ghi no", "phat sinh no", "debit", "so tien chi", "tien chi"];
const CREDIT_HEADERS = ["ghi co", "phat sinh co", "credit", "so tien thu", "tien thu"];
const AMOUNT_HEADERS = ["so tien", "amount", "thanh tien"];

/** Finds the header row in the first rows of the file and which column holds what. */
export function findColumns(rows: string[][]): { headerIndex: number; columns: Columns } | null {
  for (let i = 0; i < Math.min(rows.length, 40); i++) {
    const cells = rows[i].map(normalize);
    const find = (words: readonly string[]) => cells.findIndex((c) => c.length < 60 && hasAny(c, words));

    const anyDate = find(DATE_HEADERS);
    if (anyDate < 0) continue;
    const preferredDate = cells.findIndex((c) => hasAny(c, DATE_HEADERS) && hasAny(c, DATE_PREFERRED));
    const date = preferredDate >= 0 ? preferredDate : anyDate;

    const debit = find(DEBIT_HEADERS);
    const credit = find(CREDIT_HEADERS);
    // Several amount columns (original currency and VND): prefer the VND one, else the last.
    const amountColumns = cells
      .map((c, index) => ({ c, index }))
      .filter(({ c }) => c.length < 60 && hasAny(c, AMOUNT_HEADERS) && !hasAny(c, DEBIT_HEADERS) && !hasAny(c, CREDIT_HEADERS));
    const vnd = amountColumns.find(({ c }) => c.includes("vnd"));
    const amount = (vnd ?? amountColumns.at(-1))?.index ?? -1;

    if (debit < 0 && amount < 0) continue;
    const description = cells.findIndex((c, index) => index !== date && c.length < 60 && hasAny(c, DESCRIPTION_HEADERS));
    return { headerIndex: i, columns: { date, description, amount, debit, credit } };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Rows
// ---------------------------------------------------------------------------

/** Most common 4-digit year in the file, for dates written as "15/11". */
function guessYear(rows: string[][]): number | undefined {
  const counts = new Map<number, number>();
  for (const cell of rows.flat()) {
    for (const match of cell.matchAll(/\b(20\d{2})\b/g)) {
      const year = Number(match[1]);
      counts.set(year, (counts.get(year) ?? 0) + 1);
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}

function cleanDescription(text: string): string {
  return text.replace(/\s+/g, " ").trim().slice(0, 200);
}

function rowFromColumns(cells: string[], columns: Columns, options: Required<ParseOptions>): StatementRow | null {
  const cell = (index: number) => (index >= 0 ? (cells[index] ?? "").trim() : "");
  const date = parseDate(cell(columns.date), options.fallbackYear);
  if (!date) return null;

  let parsed: ParsedAmount | null = null;
  let isCredit = false;
  const debit = parseAmount(cell(columns.debit), true);
  const credit = parseAmount(cell(columns.credit), true);
  if (debit) parsed = debit;
  else if (credit) {
    parsed = credit;
    isCredit = true;
  } else {
    parsed = parseAmount(cell(columns.amount), true);
    isCredit = parsed?.negative ?? false;
  }
  if (!parsed) return null;

  // No description column found: use every text cell that isn't the date or a number.
  const description =
    columns.description >= 0 ? cell(columns.description) : descriptionText(cells, options.plainNumbers, options.fallbackYear);
  if (isSummary(description)) return null;
  return {
    date,
    description: cleanDescription(description),
    amount: parsed.amount,
    skip: skipReason(description, isCredit || (debit !== null && parsed.negative)),
  };
}

/** Card numbers and references: only digits, spaces and masks ("7817", "4123 XXXX XXXX 1234"). */
const REFERENCE = /^[\dx*\s-]+$/i;

/** All text cells of a row, in order, without dates, amounts and bare reference numbers. */
function descriptionText(cells: string[], plainNumbers: boolean, year: number | undefined): string {
  return cells
    .map((c) => c.trim())
    .filter((c) => c && !REFERENCE.test(c) && !parseDate(c, year) && !parseAmount(c, plainNumbers))
    .join(" ");
}

/** No usable columns: the first date, the last amount and the text in between of each row. */
function guessRow(cells: string[], options: Required<ParseOptions>): StatementRow | null {
  const trimmed = cells.map((c) => c.trim()).filter(Boolean);
  const dateIndex = trimmed.findIndex((c) => parseDate(c, options.fallbackYear));
  if (dateIndex < 0) return null;
  const date = parseDate(trimmed[dateIndex], options.fallbackYear)!;

  const rest = trimmed.slice(dateIndex + 1);
  const amounts = rest
    .map((c) => parseAmount(c, options.plainNumbers))
    .filter((a): a is ParsedAmount => a !== null);
  const parsed = amounts.at(-1);
  if (!parsed) return null;

  const description = descriptionText(rest, options.plainNumbers, options.fallbackYear);
  if (!description || isSummary(description)) return null;
  return { date, description: cleanDescription(description), amount: parsed.amount, skip: skipReason(description, parsed.negative) };
}

/** Reads all transaction rows from a statement's cells. Rows that aren't transactions are dropped. */
export function parseStatement(rows: string[][], options: ParseOptions): StatementRow[] {
  const full: Required<ParseOptions> = { ...options, fallbackYear: options.fallbackYear ?? guessYear(rows) ?? new Date().getFullYear() };
  // PDF text has no real columns: a description like "Foody | Ho Chi Minh | VN" can take one cell
  // or three, which shifts every cell after it. So only spreadsheets are read by header columns.
  const header = options.plainNumbers ? findColumns(rows) : null;
  const result: StatementRow[] = [];

  if (header) {
    for (const cells of rows.slice(header.headerIndex + 1)) {
      const row = rowFromColumns(cells, header.columns, full);
      if (row) result.push(row);
    }
    // A header that names the wrong columns reads nothing: fall back to guessing.
    if (result.length > 0) return result;
  }

  for (const cells of rows) {
    const row = guessRow(cells, full);
    if (row) result.push(row);
  }
  return result;
}
