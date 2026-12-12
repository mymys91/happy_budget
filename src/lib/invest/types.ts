export type Asset = "silver" | "gold";
export type TradeSide = "buy" | "sell";

/** A row of investment_trades. quantity is in lượng; amount is the total VND paid (buy) or received (sell). */
export type Trade = {
  id: string;
  asset: Asset;
  company: string;
  side: TradeSide;
  quantity: number;
  amount: number;
  occurred_on: string; // YYYY-MM-DD
  note: string | null;
  created_at: string;
};

/** A row of latest_market_prices. Prices are VND per lượng. */
export type MarketPrice = {
  source: string;
  asset: Asset;
  product: string;
  buy_price: number;
  sell_price: number | null;
  fetched_at: string;
};
