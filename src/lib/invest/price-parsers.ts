/*
 * Turns the companies' public price pages into numbers.
 * Kept free of network code so it can be tested with saved copies of the pages.
 * If a company changes its page, these functions throw with a message saying what was not found,
 * and the scheduled job fails loudly instead of saving a wrong price.
 */

export type ParsedPrice = {
  product: string;
  /** What the company pays you, VND per lượng. */
  buyPrice: number;
  /** What the company charges you, VND per lượng, when listed. */
  sellPrice: number | null;
};

/** "1,554,000" or " 1.554.000 " -> 1554000; "_" or "" -> null. */
export function parseVndNumber(value: string): number | null {
  const digits = value.replace(/[^\d]/g, "");
  return digits ? Number(digits) : null;
}

function stripTags(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Phú Quý's reference product: their own 999 silver, priced per lượng. */
export const PHUQUY_PRODUCT = "BẠC MIẾNG PHÚ QUÝ 999 1 LƯỢNG";

/** Reads https://giabac.phuquygroup.vn/ (an HTML table with buy and sell columns). */
export function parsePhuQuy(html: string): ParsedPrice {
  const rows = html.match(/<tr[\s\S]*?<\/tr>/gi) ?? [];
  for (const row of rows) {
    const name = row.match(/class="[^"]*silver-product-name[^"]*"[^>]*>([\s\S]*?)<\/td>/i);
    if (!name || stripTags(name[1]).toUpperCase() !== PHUQUY_PRODUCT) continue;

    const buy = row.match(/class="[^"]*silver-buy-price[^"]*"[^>]*>([\s\S]*?)<\/td>/i);
    const sell = row.match(/class="[^"]*silver-sell-price[^"]*"[^>]*>([\s\S]*?)<\/td>/i);
    const buyPrice = buy ? parseVndNumber(stripTags(buy[1])) : null;
    if (!buyPrice) throw new Error(`Phú Quý: no buy price in the "${PHUQUY_PRODUCT}" row`);
    return { product: PHUQUY_PRODUCT, buyPrice, sellPrice: sell ? parseVndNumber(stripTags(sell[1])) : null };
  }
  throw new Error(`Phú Quý: row "${PHUQUY_PRODUCT}" not found (${rows.length} table rows on the page)`);
}

/** Ancarat's reference product code: Ngân Long Quảng Tiến 999 - 1 lượng. */
export const ANCARAT_CODE = "A4";

/**
 * Reads https://ancarat.com/api/price-data?type=silver: a JSON array of rows
 * [name, sell price (bán ra), buy price (mua vào), code, ...]. The first row is a header.
 */
export function parseAncarat(json: unknown): ParsedPrice {
  if (!Array.isArray(json)) throw new Error("Ancarat: expected a JSON array");
  const row = json.find((r): r is string[] => Array.isArray(r) && r[3] === ANCARAT_CODE);
  if (!row) throw new Error(`Ancarat: product code "${ANCARAT_CODE}" not found (${json.length} rows)`);

  const buyPrice = parseVndNumber(String(row[2] ?? ""));
  if (!buyPrice) throw new Error(`Ancarat: no buy price for "${row[0]}"`);
  return { product: String(row[0]), buyPrice, sellPrice: parseVndNumber(String(row[1] ?? "")) };
}

/**
 * Catches a page change that still parses but gives nonsense (e.g. a price per kg read as per lượng).
 * Silver in Vietnam is around 1–3 million VND per lượng; this allows a wide margin either side.
 */
export function assertPlausibleSilverPrice(price: ParsedPrice, source: string): void {
  const { buyPrice, sellPrice } = price;
  if (buyPrice < 200_000 || buyPrice > 20_000_000) {
    throw new Error(`${source}: buy price ${buyPrice} VND/lượng looks wrong`);
  }
  if (sellPrice !== null && sellPrice < buyPrice) {
    throw new Error(`${source}: sell price ${sellPrice} is below buy price ${buyPrice}`);
  }
}
