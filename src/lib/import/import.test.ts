import { describe, expect, it } from "vitest";

import { piecesToRows } from "./read-file";
import { parseAmount, parseDate, parseStatement, skipReason } from "./statement";

describe("parseDate", () => {
  it("reads Vietnamese day-first dates", () => {
    expect(parseDate("15/11/2026")).toBe("2026-11-15");
    expect(parseDate("05-01-26")).toBe("2026-01-05");
    expect(parseDate("2026-11-15")).toBe("2026-11-15");
    expect(parseDate("15/11/2026 10:32")).toBe("2026-11-15");
  });

  it("reads month-first when day-first is impossible", () => {
    expect(parseDate("11/25/2026")).toBe("2026-11-25");
  });

  it("uses the fallback year for short dates", () => {
    expect(parseDate("15/11", 2026)).toBe("2026-11-15");
    expect(parseDate("15/11")).toBeNull();
  });

  it("rejects non-dates", () => {
    expect(parseDate("31/02/2026")).toBeNull();
    expect(parseDate("1.500.000")).toBeNull();
    expect(parseDate("Grab")).toBeNull();
  });
});

describe("parseAmount", () => {
  it("reads common money formats", () => {
    expect(parseAmount("1.500.000", false)).toEqual({ amount: 1_500_000, negative: false });
    expect(parseAmount("1,500,000.00", false)).toEqual({ amount: 1_500_000, negative: false });
    expect(parseAmount("1 500 000 VND", false)).toEqual({ amount: 1_500_000, negative: false });
    expect(parseAmount("250.000 đ", false)).toEqual({ amount: 250_000, negative: false });
  });

  it("marks credits", () => {
    expect(parseAmount("-500,000", false)?.negative).toBe(true);
    expect(parseAmount("(500.000)", false)?.negative).toBe(true);
    expect(parseAmount("500.000 CR", false)?.negative).toBe(true);
  });

  it("only takes plain digits from spreadsheets", () => {
    expect(parseAmount("1500000", true)).toEqual({ amount: 1_500_000, negative: false });
    expect(parseAmount("1500000", false)).toBeNull();
    expect(parseAmount("12.5", true)).toEqual({ amount: 13, negative: false });
  });

  it("rejects text and zero", () => {
    expect(parseAmount("abc", true)).toBeNull();
    expect(parseAmount("0", true)).toBeNull();
    expect(parseAmount("", true)).toBeNull();
  });
});

describe("skipReason", () => {
  it("finds card payments but not shop payments", () => {
    expect(skipReason("THANH TOAN THE TIN DUNG", false)).toBe("payment");
    expect(skipReason("Thanh toán dư nợ thẻ", false)).toBe("payment");
    expect(skipReason("PAYMENT RECEIVED - THANK YOU", false)).toBe("payment");
    expect(skipReason("Thanh toan tai SHOPEE", false)).toBeNull();
  });

  it("finds refunds and credit rows", () => {
    expect(skipReason("Hoàn tiền giao dịch", false)).toBe("credit");
    expect(skipReason("GRAB*FOOD", true)).toBe("credit");
  });
});

describe("parseStatement", () => {
  it("reads a spreadsheet with debit and credit columns", () => {
    const rows = [
      ["NGÂN HÀNG ABC - SAO KÊ THẺ TÍN DỤNG"],
      ["Ngày giao dịch", "Ngày hạch toán", "Nội dung", "Ghi nợ", "Ghi có"],
      ["2026-11-02", "2026-11-03", "GRAB*FOOD HCM", "125000", ""],
      ["2026-11-05", "2026-11-05", "THANH TOAN THE", "", "5000000"],
      ["2026-11-06", "2026-11-07", "Hoan tien SHOPEE", "", "50000"],
      ["", "", "Tổng cộng", "125000", "5050000"],
    ];
    expect(parseStatement(rows, { plainNumbers: true })).toEqual([
      { date: "2026-11-02", description: "GRAB*FOOD HCM", amount: 125_000, skip: null },
      { date: "2026-11-05", description: "THANH TOAN THE", amount: 5_000_000, skip: "payment" },
      { date: "2026-11-06", description: "Hoan tien SHOPEE", amount: 50_000, skip: "credit" },
    ]);
  });

  it("reads one signed amount column and prefers the VND one", () => {
    const rows = [
      ["Transaction date", "Description", "Amount (USD)", "Amount (VND)"],
      ["15/11/2026", "NETFLIX.COM", "10.99", "279.000"],
      ["16/11/2026", "PAYMENT - THANK YOU", "", "-3.000.000"],
      ["17/11/2026", "Dư nợ kỳ trước", "", "3.000.000"],
    ];
    expect(parseStatement(rows, { plainNumbers: true })).toEqual([
      { date: "2026-11-15", description: "NETFLIX.COM", amount: 279_000, skip: null },
      { date: "2026-11-16", description: "PAYMENT - THANK YOU", amount: 3_000_000, skip: "payment" },
    ]);
  });

  it("guesses rows when there is no header (PDF text)", () => {
    const rows = [
      ["Sao kê tháng 11/2026"],
      ["02/11", "03/11", "CIRCLE K 123 HCM", "4123XXXX1234", "45.000"],
      ["05/11", "05/11", "THANH TOAN DU NO", "2.000.000 CR"],
      ["Trang 1/2"],
    ];
    expect(parseStatement(rows, { plainNumbers: false })).toEqual([
      { date: "2026-11-02", description: "CIRCLE K 123 HCM", amount: 45_000, skip: null },
      { date: "2026-11-05", description: "THANH TOAN DU NO", amount: 2_000_000, skip: "payment" },
    ]);
  });

  it("reads PDF rows whose description is split over several cells (Sacombank layout)", () => {
    const rows = [
      ["Ngày giao dịch", "Ngày bút toán", "Thẻ", "Diễn giải", "Số tiền (VND)"],
      ["PREVIOUS BALANCE", "2.690.883"],
      ["21-10-2026", "23-10-2026", "7817", "Foody", "Ho Chi Minh", "VN", "77.000"],
      ["24-10-2026", "24-10-2026", "7817", "Shopee", "30.000"],
      ["02-11-2026", "04-11-2026", "7817", "ANTHROPIC* CLAUDE SUB", "ANTHROPIC.COMUS", "593.619"],
      ["02-11-2026", "0", "7817", "USD", "22.22+"],
      ["13-11-2026", "13-11-2026", "7817", "PMT Napas IBFT 037473-1201", "SL1644323923", "2.700.000 CR"],
    ];
    expect(parseStatement(rows, { plainNumbers: false })).toEqual([
      { date: "2026-10-21", description: "Foody Ho Chi Minh VN", amount: 77_000, skip: null },
      { date: "2026-10-24", description: "Shopee", amount: 30_000, skip: null },
      { date: "2026-11-02", description: "ANTHROPIC* CLAUDE SUB ANTHROPIC.COMUS", amount: 593_619, skip: null },
      { date: "2026-11-13", description: "PMT Napas IBFT 037473-1201 SL1644323923", amount: 2_700_000, skip: "payment" },
    ]);
  });
});

describe("piecesToRows", () => {
  it("groups PDF text into lines and cells", () => {
    const piece = (text: string, x: number, y: number) => ({ text, x, y, width: text.length * 5, size: 10 });
    expect(
      piecesToRows([
        piece("45.000", 400, 700),
        piece("02/11/2026", 20, 700.5),
        piece("CIRCLE", 120, 700),
        piece("K", 153, 700),
        piece("Total", 20, 680),
      ]),
    ).toEqual([["02/11/2026", "CIRCLE K", "45.000"], ["Total"]]);
  });
});
