import { describe, expect, it } from "vitest";

import { buildPortfolio, profitRatio } from "./portfolio";
import type { HoldingPrice, Trade } from "./types";

let seq = 0;
function trade(company: string, side: Trade["side"], quantity: number, unitPrice: number, occurred_on: string, asset: Trade["asset"] = "silver"): Trade {
  seq += 1;
  return { id: String(seq), asset, company, side, quantity, amount: Math.round(quantity * unitPrice), occurred_on, note: null, created_at: `2026-01-01T00:00:${String(seq).padStart(2, "0")}Z` };
}

const prices: HoldingPrice[] = [
  { asset: "silver", company: "phuquy", price: 1_600_000, updated_at: "2026-12-12T01:00:00Z" },
  { asset: "silver", company: "ancarat", price: 1_500_000, updated_at: "2026-12-12T01:00:00Z" },
];

describe("buildPortfolio", () => {
  const trades = [
    trade("phuquy", "buy", 2, 1_400_000, "2026-01-10"),
    trade("phuquy", "buy", 2, 1_600_000, "2026-03-10"),
    trade("phuquy", "sell", 1, 1_700_000, "2026-06-01"), // avg cost 1.5m -> +200k realized
    trade("ancarat", "buy", 1.5, 1_550_000, "2026-02-01"),
    trade("Bảo Tín", "buy", 0.5, 1_520_000, "2026-02-02"), // no market price
  ];
  const portfolio = buildPortfolio(trades, prices);
  const by = (company: string) => portfolio.groups[0].holdings.find((h) => h.company === company)!;

  it("uses average cost for sells", () => {
    const pq = by("phuquy");
    expect(pq.quantity).toBe(3);
    expect(pq.averageCost).toBe(1_500_000);
    expect(pq.costBasis).toBe(4_500_000);
    expect(pq.realizedProfit).toBe(200_000);
    expect(pq.totalBought).toBe(6_000_000);
    expect(pq.totalSold).toBe(1_700_000);
  });

  it("values holdings at the price the user typed", () => {
    expect(by("phuquy").marketValue).toBe(4_800_000);
    expect(by("phuquy").unrealizedProfit).toBe(300_000);
    expect(by("ancarat").unrealizedProfit).toBe(-75_000);
  });

  it("keeps companies without a price at cost", () => {
    const bt = by("Bảo Tín");
    expect(bt.marketValue).toBeNull();
    expect(portfolio.totals.unpricedCost).toBe(760_000);
  });

  it("adds up totals across companies", () => {
    expect(portfolio.groups[0].quantity).toBe(5);
    expect(portfolio.totals.costBasis).toBe(4_500_000 + 2_325_000 + 760_000);
    expect(portfolio.totals.marketValue).toBe(4_800_000 + 2_250_000 + 760_000);
    expect(portfolio.totals.unrealizedProfit).toBe(300_000 - 75_000);
    expect(portfolio.totals.realizedProfit).toBe(200_000);
  });

  it("avoids floating point drift with decimal quantities", () => {
    const p = buildPortfolio(
      [trade("phuquy", "buy", 0.1, 1_000_000, "2026-01-01"), trade("phuquy", "buy", 0.2, 1_000_000, "2026-01-02"), trade("phuquy", "sell", 0.3, 1_100_000, "2026-01-03")],
      prices,
    );
    const [h] = p.groups[0].holdings;
    expect(h.quantity).toBe(0);
    expect(h.costBasis).toBe(0);
    expect(h.realizedProfit).toBe(30_000);
  });

  it("flags selling more than was held", () => {
    const p = buildPortfolio([trade("ancarat", "buy", 1, 1_500_000, "2026-01-01"), trade("ancarat", "sell", 2, 1_600_000, "2026-01-02")], prices);
    const [h] = p.groups[0].holdings;
    expect(h.oversold).toBe(true);
    expect(h.quantity).toBe(0);
    // Only 1 of the 2 sold was held: half of the 3.2m received counts against the 1.5m cost.
    expect(h.realizedProfit).toBe(100_000);
  });

  it("groups assets and uses prices the user typed", () => {
    const typed: HoldingPrice[] = [
      { asset: "crypto", company: "BTC", price: 2_500_000_000, updated_at: "2026-12-12T00:00:00Z" },
      { asset: "silver", company: "phuquy", price: 1_600_000, updated_at: "2026-12-12T00:00:00Z" },
    ];
    const p = buildPortfolio(
      [
        trade("BTC", "buy", 0.00123456, 2_000_000_000, "2026-03-01", "crypto"),
        trade("FPT", "buy", 100, 120_000, "2026-03-02", "stock"),
        trade("phuquy", "buy", 1, 1_500_000, "2026-03-03"),
      ],
      typed,
    );
    expect(p.groups.map((g) => g.asset)).toEqual(["silver", "crypto", "stock"]);
    const btc = p.groups[1].holdings[0];
    expect(btc.quantity).toBe(0.00123456);
    expect(btc.costBasis).toBe(2_469_120);
    expect(btc.marketValue).toBe(3_086_400);
    expect(p.groups[0].holdings[0]).toMatchObject({ marketPrice: 1_600_000, marketValue: 1_600_000 });
    expect(p.groups[2].holdings[0].marketValue).toBeNull();
    expect(p.totals.costBasis).toBe(2_469_120 + 12_000_000 + 1_500_000);
    expect(p.totals.unpricedCost).toBe(12_000_000);
  });

  it("computes profit ratio", () => {
    expect(profitRatio(50, 1000)).toBe(0.05);
    expect(profitRatio(null, 1000)).toBeNull();
    expect(profitRatio(10, 0)).toBeNull();
  });
});

describe("quantity input", async () => {
  const { parseQuantityInput, toBaseQuantity } = await import("./units");

  it("accepts decimal comma or dot", () => {
    expect(parseQuantityInput("2,5")).toBe(2.5);
    expect(parseQuantityInput("1.25")).toBe(1.25);
    expect(parseQuantityInput("0")).toBeNull();
    expect(parseQuantityInput("1.2345")).toBeNull();
    expect(parseQuantityInput("abc")).toBeNull();
  });

  it("allows as many decimals as the asset keeps", () => {
    expect(parseQuantityInput("0,00123456", 8)).toBe(0.00123456);
    expect(parseQuantityInput("100", 0)).toBe(100);
    expect(parseQuantityInput("1.5", 0)).toBeNull();
  });

  it("converts to the base unit", () => {
    expect(toBaseQuantity(1, "kg", "silver")).toBe(26.667);
    expect(toBaseQuantity(3, "luong", "silver")).toBe(3);
    expect(toBaseQuantity(5, "chi", "gold")).toBe(0.5);
    expect(toBaseQuantity(0.00123456, "coin", "crypto")).toBe(0.00123456);
  });
});
