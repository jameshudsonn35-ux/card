import { requireUser } from "@/lib/auth";
import { getMarketplaceView } from "@/lib/data";
import { MarketplaceBrowser } from "@/components/marketplace";
import { PageHeader } from "@/components/ui";
import { fxConvertRate } from "@/lib/quotes";
import { db } from "@/db";
import { wallets } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Buy Gift Cards" };

export default async function DashboardBuyPage() {
  const user = await requireUser("/dashboard/buy");
  const [data, walletRows] = await Promise.all([
    getMarketplaceView(),
    db.select().from(wallets).where(eq(wallets.userId, user.id)),
  ]);
  const walletBalances = Object.fromEntries(walletRows.map((w) => [w.currencyCode, w.balance]));
  const stockCurrencies = [...new Set(data.stock.map((s) => s.currency))];
  const fxEntries = await Promise.all(
    stockCurrencies.map(async (c) => [c, (await fxConvertRate(c, user.preferredCurrency))?.toNumber() ?? null] as const),
  );
  const fxMap = Object.fromEntries(fxEntries);
  return (
    <div>
      <PageHeader title="Buy gift cards" description={`Instant delivery from verified inventory. Prices are charged to your ${user.preferredCurrency} wallet at reference FX.`} />
      <MarketplaceBrowser
        {...data}
        mode="shop"
        walletBalances={walletBalances}
        fxMap={fxMap}
        preferredCurrency={user.preferredCurrency}
      />
    </div>
  );
}
