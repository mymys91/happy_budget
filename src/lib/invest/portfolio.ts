import type { Asset, MarketPrice, Trade } from "./types";

/*
 * Profit is worked out per company with the average-cost method, the usual way
 * Vietnamese silver/gold shops and investors count it:
 *   - a buy adds its quantity and cost to the holding;
 *   - a sell removes quantity at the current average cost, and the difference between
 *     the sell price and that average cost is realized profit.
 * What is still held is valued at the company's buy-back price (giá mua vào):
 * that is the money you would actually get if you sold to them today.
 *
 * Quantities are counted in thousandths of a lượng (integers) so 0.1 + 0.2 never becomes 0.30000000000000004.
 */

export type Holding = {
  company: string;
  asset: Asset;
  /** Lượng still held. */
  quantity: number;
  /** Cost of what is still held, at average cost. */
  costBasis: number;
  /** costBasis / quantity, or null when nothing is held. */
  averageCost: number | null;
  /** Total paid for all buys, ever. */
  totalBought: number;
  /** Total received from all sells, ever. */
  totalSold: number;
  /** Profit already earned from sells. */
  realizedProfit: number;
  /** Company's buy-back price per lượng, or null when we have no price for this company. */
  marketPrice: number | null;
  marketPriceAt: string | null;
  /** quantity × marketPrice, or null without a price. */
  marketValue: number | null;
  /** marketValue − costBasis, or null without a price. */
  unrealizedProfit: number | null;
  /** True when a sell was larger than what was held at that time (likely a typo). */
  oversold: boolean;
};

export type Portfolio = {
  holdings: Holding[];
  totals: {
    quantity: number;
    costBasis: number;
    totalBought: number;
    realizedProfit: number;
    /** Sum over holdings that have a market price. */
    marketValue: number;
    unrealizedProfit: number;
    /** Cost basis of holdings with no market price (valued at cost in marketValue). */
    unpricedCost: number;
  };
};

const MILLI = 1000;
const toMilli = (quantity: number) => Math.round(quantity * MILLI);

function byTime(a: Trade, b: Trade) {
  return a.occurred_on.localeCompare(b.occurred_on) || a.created_at.localeCompare(b.created_at);
}

export function buildPortfolio(trades: Trade[], prices: MarketPrice[], asset: Asset = "silver"): Portfolio {
  const priceBySource = new Map(prices.filter((p) => p.asset === asset).map((p) => [p.source, p]));
  const groups = new Map<string, Trade[]>();
  for (const trade of trades.filter((t) => t.asset === asset).sort(byTime)) {
    groups.set(trade.company, [...(groups.get(trade.company) ?? []), trade]);
  }

  const holdings: Holding[] = [...groups.entries()].map(([company, companyTrades]) => {
    let milli = 0;
    let cost = 0;
    let totalBought = 0;
    let totalSold = 0;
    let realized = 0;
    let oversold = false;

    for (const trade of companyTrades) {
      const tradeMilli = toMilli(trade.quantity);
      const amount = trade.amount;
      if (trade.side === "buy") {
        milli += tradeMilli;
        cost += amount;
        totalBought += amount;
        continue;
      }
      totalSold += amount;
      const soldMilli = Math.min(tradeMilli, milli);
      if (soldMilli < tradeMilli) oversold = true;
      const averageCost = milli > 0 ? cost / (milli / MILLI) : 0;
      // Only the part that was actually held counts; its share of the sale money is its proceeds.
      const proceeds = amount * (soldMilli / tradeMilli);
      realized += proceeds - (soldMilli / MILLI) * averageCost;
      cost -= (soldMilli / MILLI) * averageCost;
      milli -= soldMilli;
      if (milli === 0) cost = 0; // clear tiny rounding leftovers
    }

    const quantity = milli / MILLI;
    const price = priceBySource.get(company) ?? null;
    const marketValue = price ? quantity * price.buy_price : null;
    return {
      company,
      asset,
      quantity,
      costBasis: Math.round(cost),
      averageCost: quantity > 0 ? Math.round(cost / quantity) : null,
      totalBought: Math.round(totalBought),
      totalSold: Math.round(totalSold),
      realizedProfit: Math.round(realized),
      marketPrice: price?.buy_price ?? null,
      marketPriceAt: price?.fetched_at ?? null,
      marketValue: marketValue === null ? null : Math.round(marketValue),
      unrealizedProfit: marketValue === null ? null : Math.round(marketValue - cost),
      oversold,
    };
  });

  holdings.sort((a, b) => b.costBasis - a.costBasis || a.company.localeCompare(b.company));

  const totals = holdings.reduce(
    (sum, h) => ({
      quantity: sum.quantity + toMilli(h.quantity),
      costBasis: sum.costBasis + h.costBasis,
      totalBought: sum.totalBought + h.totalBought,
      realizedProfit: sum.realizedProfit + h.realizedProfit,
      marketValue: sum.marketValue + (h.marketValue ?? h.costBasis),
      unrealizedProfit: sum.unrealizedProfit + (h.unrealizedProfit ?? 0),
      unpricedCost: sum.unpricedCost + (h.marketValue === null ? h.costBasis : 0),
    }),
    { quantity: 0, costBasis: 0, totalBought: 0, realizedProfit: 0, marketValue: 0, unrealizedProfit: 0, unpricedCost: 0 },
  );

  return { holdings, totals: { ...totals, quantity: totals.quantity / MILLI } };
}

/** Profit as a share of cost, e.g. 0.052 for +5.2%. Null when there is no cost. */
export function profitRatio(profit: number | null, cost: number): number | null {
  return profit === null || cost <= 0 ? null : profit / cost;
}
