/**
 * Reads a statement file in the browser into tables of text cells, for ./statement.ts.
 * Nothing is uploaded: the file never leaves the person's device.
 * The PDF and Excel libraries are big, so they load only when a file of that type is picked.
 */

export type Table = string[][];

export type ReadResult =
  | { ok: true; tables: Table[]; plainNumbers: boolean }
  | { ok: false; error: "unsupported" | "passwordNeeded" | "wrongPassword" | "unreadable" };

export const ACCEPTED_FILES = ".pdf,.xlsx,.xls,.csv";

export async function readStatementFile(file: File, password?: string): Promise<ReadResult> {
  const name = file.name.toLowerCase();
  try {
    if (name.endsWith(".pdf")) return await readPdf(file, password);
    if (name.endsWith(".csv")) return { ok: true, tables: await readSpreadsheet(await file.text()), plainNumbers: true };
    if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
      return { ok: true, tables: await readSpreadsheet(await file.arrayBuffer()), plainNumbers: true };
    }
    return { ok: false, error: "unsupported" };
  } catch (error) {
    console.error("[import] could not read statement", error);
    return { ok: false, error: "unreadable" };
  }
}

// ---------------------------------------------------------------------------
// Excel / CSV (SheetJS)
// ---------------------------------------------------------------------------

async function readSpreadsheet(data: ArrayBuffer | string): Promise<Table[]> {
  const XLSX = await import("@e965/xlsx");
  // CSV text stays text (raw): SheetJS would read "02/11/2026" month first, but banks here write day first.
  const book =
    typeof data === "string" ? XLSX.read(data, { type: "string", raw: true }) : XLSX.read(data, { type: "array", cellDates: true });
  return book.SheetNames.map((sheetName) => {
    const rows = XLSX.utils.sheet_to_json<unknown[]>(book.Sheets[sheetName], { header: 1, raw: true, defval: "" });
    return rows.map((row) => row.map(cellText));
  });
}

function cellText(value: unknown): string {
  if (value instanceof Date) {
    // SheetJS can land a few seconds before midnight; round to the nearest minute first.
    const d = new Date(Math.round(value.getTime() / 60_000) * 60_000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  return value === null || value === undefined ? "" : String(value);
}

// ---------------------------------------------------------------------------
// PDF (pdf.js)
// ---------------------------------------------------------------------------

type TextPiece = { text: string; x: number; y: number; width: number; size: number };

async function readPdf(file: File, password?: string): Promise<ReadResult> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

  let pdf;
  try {
    pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), password }).promise;
  } catch (error) {
    // Many banks lock statements with a password (often the birthday or ID number).
    // pdf.js does not export PasswordException, so it is recognised by name.
    if (error instanceof Error && error.name === "PasswordException") {
      const wrong = (error as Error & { code?: number }).code === pdfjs.PasswordResponses.INCORRECT_PASSWORD;
      return { ok: false, error: wrong ? "wrongPassword" : "passwordNeeded" };
    }
    throw error;
  }

  const rows: Table = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    const pieces: TextPiece[] = [];
    for (const item of content.items) {
      if (!("str" in item) || !item.str.trim()) continue;
      pieces.push({
        text: item.str,
        x: item.transform[4],
        y: item.transform[5],
        width: item.width,
        size: Math.abs(item.transform[3]) || 10,
      });
    }
    rows.push(...piecesToRows(pieces));
  }
  await pdf.loadingTask.destroy();
  return { ok: true, tables: [rows], plainNumbers: false };
}

/**
 * A PDF is just text drawn at positions. Pieces on the same height make a line, and
 * a wide gap between pieces starts a new cell, which rebuilds the statement's columns.
 */
export function piecesToRows(pieces: TextPiece[]): Table {
  const lines: TextPiece[][] = [];
  for (const piece of [...pieces].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const line = lines.at(-1);
    if (line && Math.abs(line[0].y - piece.y) <= piece.size * 0.4) line.push(piece);
    else lines.push([piece]);
  }

  return lines.map((line) => {
    const cells: string[] = [];
    let end = -Infinity;
    for (const piece of line.sort((a, b) => a.x - b.x)) {
      const gap = piece.x - end;
      if (cells.length > 0 && gap < piece.size * 0.8) {
        cells[cells.length - 1] += gap > piece.size * 0.15 ? ` ${piece.text}` : piece.text;
      } else {
        cells.push(piece.text);
      }
      end = piece.x + piece.width;
    }
    return cells.map((c) => c.trim());
  });
}
