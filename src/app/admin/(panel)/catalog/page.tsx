import { asc, eq } from "drizzle-orm";
import { requireStaff } from "@/lib/auth";
import { db } from "@/db";
import { giftCardCategories, giftCardBrands, giftCardBrandCountries, countries } from "@/db/schema";
import { PageHeader, Card, StatusBadge } from "@/components/ui";
import { BrandMark } from "@/components/brand";
import { CategoryModal, BrandModal, BrandCountriesModal } from "@/components/admin-forms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Catalog" };

export default async function CatalogAdminPage() {
  await requireStaff(["giftcards.view"]);
  const [cats, brands, bcs, countryRows] = await Promise.all([
    db.select().from(giftCardCategories).orderBy(asc(giftCardCategories.displayOrder)),
    db.select().from(giftCardBrands).orderBy(asc(giftCardBrands.displayOrder), asc(giftCardBrands.name)),
    db.select().from(giftCardBrandCountries),
    db.select({ id: countries.id, name: countries.name }).from(countries).orderBy(asc(countries.name)),
  ]);

  return (
    <div className="space-y-8">
      <PageHeader title="Catalog management" description="Categories, brands, countries and denominations." />
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-ink">Categories</h2>
        </div>
        <CategoryModal categories={cats} />
      </section>
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-ink">Brands</h2>
          <BrandModal categories={cats.map((c) => ({ id: c.id, name: c.name }))} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {brands.map((b) => {
            const brandCountries = bcs.filter((bc) => bc.brandId === b.id);
            return (
              <Card key={b.id} className="p-5">
                <div className="flex items-start justify-between">
                  <BrandMark name={b.name} color={b.color} textColor={b.textColor} imageUrl={b.imageUrl} size="md" />
                  <StatusBadge status={b.active ? "active" : "disabled"} />
                </div>
                <h3 className="mt-3 font-display text-lg font-semibold text-ink">{b.name}</h3>
                <p className="text-xs text-ink-muted">{cats.find((c) => c.id === b.categoryId)?.name}</p>
                <p className="mt-1 text-xs text-ink-muted">
                  {[b.buyEnabled && "Buy", b.sellEnabled && "Sell"].filter(Boolean).join(" · ") || "Trading off"}
                </p>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  <BrandModal categories={cats.map((c) => ({ id: c.id, name: c.name }))} brand={b} />
                  <BrandCountriesModal
                    brandId={b.id} brandName={b.name}
                    countries={countryRows}
                    current={brandCountries.map((bc) => ({
                      countryId: bc.countryId,
                      denominations: (bc.denominations as number[]) ?? [],
                      active: bc.active,
                    }))}
                  />
                </div>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
