import { ASSETS, type Asset } from "./assets";
import { isPriceSource } from "./sources";
import type { HoldingPrice, MarketPrice, Trade } from "./types";

/*
 * Profit is worked out per holding (asset + company/ticker) with the average-cost method:
 *   - a buy adds its quantity and cost to the holding;
 *   - a sell removes quantity at the current average cost, and the difference between
 *     the sell price and that average cost is realized profit.
 * What is still held is valued at today's price:
 *   - silver from Phú Quý / Ancarat: the company's buy-back price (giá mua vào), fetched twice a day;
 *   - everything else: the price the user typed with "Update price".
 *
 * Quantities are counted in 1e-8 units (integers) so 0.1 + 0.2 never becomes 0.30000000000000004,
 * and crypto keeps its 8 decimals.
 */

export type PriceKind = "auto" | "manual";

export type Holding = {
  asset: Asset;
  company: string;
  /** Still held, in the asset's base unit. */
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
  /** Today's price per base unit, or null when there is none. */
  marketPrice: number | null;
  marketPriceAt: string | null;
  priceKind: PriceKind | null;
  /** quantity × marketPrice, or null without a price. */
  marketValue: number | null;
  /** marketValue − costBasis, or null without a price. */
  unrealizedProfit: number | null;
  /** True when a sell was larger than what was held at that time (likely a typo). */
  oversold: boolean;
};

export type Totals = {
  costBasis: number;
  totalBought: number;
  realizedProfit: number;
  /** Holdings without a price count at cost. */
  marketValue: number;
  unrealizedProfit: number;
  /** Cost basis of holdings with no price (valued at cost in marketValue). */
  unpricedCost: number;
};

export type AssetGroup = {
  asset: Asset;
  holdings: Holding[];
  /** Base units held; only meaningful within one asset (e.g. lượng of silver). */
  quantity: number;
  totals: Totals;
};

export type Portfolio = {
  /** One group per asset that has trades, in ASSETS order. */
  groups: AssetGroup[];
  totals: Totals;
};

const SCALE = 1e8;
const toUnits = (quantity: number) => Math.round(quantity * SCALE);

type Price = { price: number; at: string; kind: PriceKind };

function priceLookup(market: MarketPrice[], manual: HoldingPrice[]) {
  const auto = new Map(market.map((p) => [`${p.asset}|${p.source}`, p]));
  const typed = new Map(manual.map((p) => [`${p.asset}|${p.company}`, p]));
  return (asset: Asset, company: string): Price | null => {
    const fetched = asset === "silver" && isPriceSource(company) ? auto.get(`${asset}|${company}`) : undefined;
    if (fetched) return { price: fetched.buy_price, at: fetched.fetched_at, kind: "auto" };
    const own = typed.get(`${asset}|${company}`);
    return own ? { price: own.price, at: own.updated_at, kind: "manual" } : null;
  };
}

function byTime(a: Trade, b: Trade) {
  return a.occurred_on.localeCompare(b.occurred_on) || a.created_at.localeCompare(b.created_at);
}

function buildHolding(asset: Asset, company: string, trades: Trade[], price: Price | null): Holding {
  let units = 0;
  let cost = 0;
  let totalBought = 0;
  let totalSold = 0;
  let realized = 0;
  let oversold = false;

  for (const trade of trades) {
    const tradeUnits = toUnits(trade.quantity);
    if (trade.side === "buy") {
      units += tradeUnits;
      cost += trade.amount;
      totalBought += trade.amount;
      continue;
    }
    totalSold += trade.amount;
    const soldUnits = Math.min(tradeUnits, units);
    if (soldUnits < tradeUnits) oversold = true;
    const averageCost = units > 0 ? cost / units : 0; // per 1e-8 unit
    // Only the part that was actually held counts; its share of the sale money is its proceeds.
    const proceeds = trade.amount * (soldUnits / tradeUnits);
    realized += proceeds - soldUnits * averageCost;
    cost -= soldUnits * averageCost;
    units -= soldUnits;
    if (units === 0) cost = 0; // clear tiny rounding leftovers
  }

  const quantity = units / SCALE;
  const marketValue = price ? quantity * price.price : null;
  return {
    asset,
    company,
    quantity,
    costBasis: Math.round(cost),
    averageCost: quantity > 0 ? Math.round(cost / quantity) : null,
    totalBought: Math.round(totalBought),
    totalSold: Math.round(totalSold),
    realizedProfit: Math.round(realized),
    marketPrice: price?.price ?? null,
    marketPriceAt: price?.at ?? null,
    priceKind: price?.kind ?? null,
    marketValue: marketValue === null ? null : Math.round(marketValue),
    unrealizedProfit: marketValue === null ? null : Math.round(marketValue - cost),
    oversold,
  };
}

const EMPTY_TOTALS: Totals = { costBasis: 0, totalBought: 0, realizedProfit: 0, marketValue: 0, unrealizedProfit: 0, unpricedCost: 0 };

export function sumHoldings(holdings: Holding[]): Totals {
  return holdings.reduce(
    (sum, h) => ({
      costBasis: sum.costBasis + h.costBasis,
      totalBought: sum.totalBought + h.totalBought,
      realizedProfit: sum.realizedProfit + h.realizedProfit,
      marketValue: sum.marketValue + (h.marketValue ?? h.costBasis),
      unrealizedProfit: sum.unrealizedProfit + (h.unrealizedProfit ?? 0),
      unpricedCost: sum.unpricedCost + (h.marketValue === null ? h.costBasis : 0),
    }),
    EMPTY_TOTALS,
  );
}

export function buildPortfolio(trades: Trade[], marketPrices: MarketPrice[], holdingPrices: HoldingPrice[] = []): Portfolio {
  const priceFor = priceLookup(marketPrices, holdingPrices);

  const tradesByHolding = new Map<string, Trade[]>();
  for (const trade of [...trades].sort(byTime)) {
    const key = `${trade.asset}|${trade.company}`;
    tradesByHolding.set(key, [...(tradesByHolding.get(key) ?? []), trade]);
  }

  const holdings = [...tradesByHolding.values()].map((list) => {
    const { asset, company } = list[0];
    return buildHolding(asset, company, list, priceFor(asset, company));
  });
  holdings.sort((a, b) => b.costBasis - a.costBasis || a.company.localeCompare(b.company));

  const groups: AssetGroup[] = ASSETS.map((asset) => {
    const list = holdings.filter((h) => h.asset === asset);
    const quantity = list.reduce((sum, h) => sum + toUnits(h.quantity), 0) / SCALE;
    return { asset, holdings: list, quantity, totals: sumHoldings(list) };
  }).filter((g) => g.holdings.length > 0);

  return { groups, totals: sumHoldings(holdings) };
}

/** Profit as a share of cost, e.g. 0.052 for +5.2%. Null when there is no cost. */
export function profitRatio(profit: number | null, cost: number): number | null {
  return profit === null || cost <= 0 ? null : profit / cost;
}
