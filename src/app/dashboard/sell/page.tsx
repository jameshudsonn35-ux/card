import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getCalculatorData, getCatalog } from "@/lib/data";
import { SellForm } from "@/components/sell-form";
import { PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sell Gift Cards" };

export default async function DashboardSellPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const user = await requireUser("/dashboard/sell");
  const sp = await searchParams;
  const [calcData, catalog] = await Promise.all([getCalculatorData(user.preferredCurrency), getCatalog()]);
  return (
    <div>
      <PageHeader
        title="Sell a gift card"
        description="Guided submission with a locked rate. Payment lands in your wallet after verification."
        actions={
          <Link
            href="/dashboard/sell/orders"
            className="btn border border-primary/25 bg-primary/[0.06] text-primary hover:border-primary/40 hover:bg-primary/10"
          >
            My trades <ArrowRight className="size-4" />
          </Link>
        }
      />
      <SellForm
        brands={calcData.calcBrands}
        brandCountries={calcData.brandCountries}
        categories={catalog.cats.map((c) => ({ id: c.id, name: c.name }))}
        preselectedBrand={sp.brand}
        preferredCurrency={user.preferredCurrency}
      />
    </div>
  );
}
