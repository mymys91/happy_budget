import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { AlertTriangle } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatVnd } from "@/lib/budget/money";
import { todayIso } from "@/lib/budget/month";
import { ASSET_CONFIG, type Asset } from "@/lib/invest/assets";
import { buildPortfolio, profitRatio, type AssetGroup, type Holding, type Totals } from "@/lib/invest/portfolio";
import { loadHoldingPrices, loadTrades } from "@/lib/invest/queries";
import { companyLabel } from "@/lib/invest/sources";
import type { Trade } from "@/lib/invest/types";
import { cn } from "@/lib/utils";

import { PageHeader } from "../page-header";
import { PriceForm } from "./price-form";
import { TradeRow } from "./trade-row";
import { TradeForm, type KnownNames } from "./trade-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("investments");
  return { title: t("title") };
}

export default async function InvestmentsPage() {
  const t = await getTranslations("investments");
  const [trades, holdingPrices] = await Promise.all([loadTrades(), loadHoldingPrices()]);
  const portfolio = buildPortfolio(trades, holdingPrices);
  const known: KnownNames = {};
  for (const tr of trades) known[tr.asset] = [...new Set([...(known[tr.asset] ?? []), tr.company])];

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />

      {trades.length > 0 && (
        <Card className="p-5">
          <p className="text-sm font-semibold text-muted-foreground">{t("summary.allTitle")}</p>
          <p className="text-3xl font-bold tabular-nums">{formatVnd(portfolio.totals.marketValue)}</p>
          <TotalsGrid totals={portfolio.totals} />
          {portfolio.totals.unpricedCost > 0 && <p className="mt-3 text-xs text-muted-foreground">{t("summary.unpricedNote")}</p>}
        </Card>
      )}

      <div className="grid grid-cols-1 items-start gap-6 [&>*]:min-w-0 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-6">
          {portfolio.groups.length === 0 ? (
            <Card className="p-8 text-center text-sm text-muted-foreground">{t("empty")}</Card>
          ) : (
            portfolio.groups.map((group) => <AssetSection key={group.asset} group={group} />)
          )}
          {trades.length > 0 && <TradeHistory trades={trades} />}
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>{t("addTitle")}</CardTitle>
            </CardHeader>
            <CardContent>
              <TradeForm today={todayIso()} known={known} />
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}

/** Label of the base unit; crypto uses the coin itself ("0,5 BTC"). */
async function unitLabel(asset: Asset, company: string) {
  const t = await getTranslations("investments.units");
  return asset === "crypto" ? company : t(ASSET_CONFIG[asset].baseUnit);
}

async function TotalsGrid({ totals }: { totals: Totals }) {
  const t = await getTranslations("investments.summary");
  return (
    <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
      <Stat label={t("cost")} value={formatVnd(totals.costBasis)} />
      <Stat label={t("value")} value={formatVnd(totals.marketValue)} />
      <Stat
        label={t("unrealized")}
        value={<Profit amount={totals.unrealizedProfit} ratio={profitRatio(totals.unrealizedProfit, totals.costBasis - totals.unpricedCost)} />}
      />
      <Stat label={t("realized")} value={<Profit amount={totals.realizedProfit} />} />
    </div>
  );
}

async function AssetSection({ group }: { group: AssetGroup }) {
  const t = await getTranslations("investments");
  const format = await getFormatter();
  // Adding up quantities only makes sense when every holding uses the same unit (lượng of silver…).
  const sameUnit = group.asset === "silver" || group.asset === "gold";
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 px-1">
        <h2 className="text-lg font-bold">{t(`assets.${group.asset}`)}</h2>
        <p className="text-sm text-muted-foreground tabular-nums">
          {sameUnit && (
            <>
              {t("summary.held", {
                quantity: `${format.number(group.quantity, { maximumFractionDigits: 3 })} ${await unitLabel(group.asset, "")}`,
              })}
              {" · "}
            </>
          )}
          {formatVnd(group.totals.marketValue)}
          {group.totals.unrealizedProfit !== 0 && (
            <>
              {" "}
              <Profit amount={group.totals.unrealizedProfit} ratio={profitRatio(group.totals.unrealizedProfit, group.totals.costBasis - group.totals.unpricedCost)} />
            </>
          )}
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 md:grid-cols-2">
        {group.holdings.map((h) => (
          <HoldingCard key={h.company} holding={h} />
        ))}
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <div className="font-bold break-words tabular-nums">{value}</div>
    </div>
  );
}

function Profit({ amount, ratio }: { amount: number | null; ratio?: number | null }) {
  if (amount === null) return <span className="text-muted-foreground">–</span>;
  const tone = amount > 0 ? "text-secondary-foreground" : amount < 0 ? "text-destructive" : "";
  return (
    <span className={tone}>
      {amount > 0 ? "+" : amount < 0 ? "−" : ""}
      {formatVnd(Math.abs(amount))}
      {ratio !== undefined && ratio !== null && (
        <span className="ml-1 text-xs font-semibold">
          ({ratio > 0 ? "+" : ""}
          {(ratio * 100).toFixed(1)}%)
        </span>
      )}
    </span>
  );
}

async function HoldingCard({ holding: h }: { holding: Holding }) {
  const t = await getTranslations("investments.holding");
  const format = await getFormatter();
  const unit = await unitLabel(h.asset, h.company);
  const decimals = ASSET_CONFIG[h.asset].decimals;
  const priceDate = h.marketPriceAt
    ? format.dateTime(new Date(h.marketPriceAt), { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" })
    : null;
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="break-words">{companyLabel(h.company)}</CardTitle>
        <CardDescription>
          {format.number(h.quantity, { maximumFractionDigits: decimals })} {unit}
          {h.averageCost !== null && <> · {t("avgCost", { price: formatVnd(h.averageCost), unit })}</>}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 text-sm">
        <Row label={t("cost")} value={formatVnd(h.costBasis)} />
        <Row label={t("value")} value={h.marketValue === null ? t("noPrice") : formatVnd(h.marketValue)} />
        <Row label={t("unrealized")} value={<Profit amount={h.unrealizedProfit} ratio={profitRatio(h.unrealizedProfit, h.costBasis)} />} />
        <Row label={t("realized")} value={<Profit amount={h.realizedProfit} />} />
        <Row label={t("bought")} value={formatVnd(h.totalBought)} muted />
        {h.totalSold > 0 && <Row label={t("sold")} value={formatVnd(h.totalSold)} muted />}
        {h.marketPrice !== null && <Row label={t("price", { unit })} value={formatVnd(h.marketPrice)} muted />}
        {priceDate && <p className="text-right text-xs text-muted-foreground">{t("priceUpdated", { date: priceDate })}</p>}
        {h.quantity > 0 && <PriceForm asset={h.asset} company={h.company} unit={unit} current={h.marketPrice} />}
        {h.oversold && (
          <p className="mt-1 flex items-start gap-2 rounded-2xl bg-accent p-2 text-xs text-accent-foreground">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            {t("oversold")}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function Row({ label, value, muted }: { label: string; value: React.ReactNode; muted?: boolean }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-3", muted && "text-xs text-muted-foreground")}>
      <span className={muted ? "" : "text-muted-foreground"}>{label}</span>
      <span className="text-right font-semibold tabular-nums">{value}</span>
    </div>
  );
}

async function TradeHistory({ trades }: { trades: Trade[] }) {
  const t = await getTranslations("investments.history");
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col divide-y divide-border">
          {trades.map((tr) => (
            <TradeRow key={tr.id} trade={tr} />
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
