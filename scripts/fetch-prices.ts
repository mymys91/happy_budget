/**
 * Reads today's silver prices from the companies' public price pages and saves them in Supabase.
 * Run by .github/workflows/fetch-prices.yml twice a day; can also be run by hand:
 *
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npx tsx scripts/fetch-prices.ts
 *   npx tsx scripts/fetch-prices.ts --dry-run      # print prices, save nothing
 *
 * The service role key can write to market_prices (it bypasses Row Level Security),
 * so it only lives in GitHub secrets, never in the app or the browser.
 */
import { createClient } from "@supabase/supabase-js";

import {
  assertPlausibleSilverPrice,
  parseAncarat,
  parsePhuQuy,
  type ParsedPrice,
} from "../src/lib/invest/price-parsers";
import type { PriceSource } from "../src/lib/invest/sources";

const USER_AGENT = "HappyBudget/1.0 (personal budget app; reads public silver prices twice a day)";
const TIMEOUT_MS = 20_000;

const SOURCES: Record<PriceSource, () => Promise<ParsedPrice>> = {
  phuquy: async () => parsePhuQuy(await download("https://giabac.phuquygroup.vn/", "text/html")),
  ancarat: async () =>
    parseAncarat(JSON.parse(await download("https://ancarat.com/api/price-data?type=silver", "application/json"))),
};

async function download(url: string, accept: string): Promise<string> {
  const response = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: accept },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`${url} answered HTTP ${response.status}`);
  return response.text();
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const rows = [];
  const failures: string[] = [];

  // Each company is read separately, so one broken page does not stop the others.
  for (const [source, read] of Object.entries(SOURCES)) {
    try {
      const price = await read();
      assertPlausibleSilverPrice(price, source);
      console.log(`${source}: buy ${price.buyPrice} / sell ${price.sellPrice ?? "-"} VND per lượng (${price.product})`);
      rows.push({
        source,
        asset: "silver",
        product: price.product,
        buy_price: price.buyPrice,
        sell_price: price.sellPrice,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`::error::${source}: ${message}`);
      failures.push(source);
    }
  }

  if (!dryRun && rows.length > 0) {
    const url = process.env.SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !serviceKey) throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (see docs/SETUP.md).");

    const supabase = createClient(new URL(url).origin, serviceKey, { auth: { persistSession: false } });
    const { error } = await supabase.from("market_prices").insert(rows);
    if (error) throw new Error(`Saving prices failed: ${error.message}`);
    console.log(`Saved ${rows.length} price(s).`);
  }

  // A non-zero exit makes GitHub email the repo owner, so a changed page gets noticed.
  if (failures.length > 0) process.exit(1);
}

main().catch((error) => {
  console.error(`::error::${error instanceof Error ? error.message : error}`);
  process.exit(1);
});
