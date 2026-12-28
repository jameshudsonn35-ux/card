import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { requireStaff, hasPerm } from "@/lib/auth";
import { db } from "@/db";
import {
  sellOrders, sellOrderImages, sellOrderStatusHistories, giftCardBrands, countries, users,
} from "@/db/schema";
import { PageHeader, Card, StatusBadge } from "@/components/ui";
import { BrandMark, Flag } from "@/components/brand";
import { SellOrderReviewButtons, AdminNoteForm } from "@/components/admin-forms";
import { formatDateTime, formatMoney, maskCode, decrypt } from "@/lib/core";

export const dynamic = "force-dynamic";

export default async function SellOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff(["sell_orders.view"]);
  const { id } = await params;
  const [row] = await db.select({
    o: sellOrders, brandName: giftCardBrands.name, brandColor: giftCardBrands.color,
    brandText: giftCardBrands.textColor, brandImageUrl: giftCardBrands.imageUrl,
    countryName: countries.name, iso2: countries.iso2,
    userName: users.fullName, userEmail: users.email, userPhone: users.phone,
  }).from(sellOrders)
    .innerJoin(giftCardBrands, eq(giftCardBrands.id, sellOrders.brandId))
    .innerJoin(countries, eq(countries.id, sellOrders.countryId))
    .innerJoin(users, eq(users.id, sellOrders.userId))
    .where(eq(sellOrders.id, id)).limit(1);
  if (!row) notFound();
  const { o } = row;

  const [images, history] = await Promise.all([
    db.select().from(sellOrderImages).where(eq(sellOrderImages.orderId, o.id)),
    db.select().from(sellOrderStatusHistories).where(eq(sellOrderStatusHistories.orderId, o.id)).orderBy(asc(sellOrderStatusHistories.createdAt)),
  ]);

  // Only specifically authorized staff may view the actual code
  const canViewCode = hasPerm(staff.role, "sell_orders.verify");
  const code = canViewCode && o.cardCodeEncrypted ? decrypt(o.cardCodeEncrypted) : null;
  const canApprove = hasPerm(staff.role, "sell_orders.approve");
  const finalized = ["approved", "rejected", "completed", "cancelled"].includes(o.status);

  return (
    <div className="space-y-5">
      <Link href="/admin/sell-orders" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-muted hover:text-ink">
        <ArrowLeft className="size-4" /> Verification queue
      </Link>
      <PageHeader title={`Trade ${o.reference}`} description={`Submitted ${formatDateTime(o.createdAt)}`} />
      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          <Card>
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-4">
                <BrandMark name={row.brandName} color={row.brandColor} textColor={row.brandText} imageUrl={row.brandImageUrl} size="lg" />
                <div>
                  <p className="font-display text-xl font-semibold text-ink">{row.brandName}</p>
                  <p className="flex items-center gap-2 text-sm text-ink-muted"><Flag iso2={row.iso2} size="sm" />{row.countryName} · {o.format === "ecode" ? "E-code" : "Physical"}</p>
                </div>
              </div>
              <StatusBadge status={o.status} />
            </div>
            <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div><dt className="text-xs text-ink-muted">Card balance</dt><dd className="tabular font-semibold text-ink">{o.currencyCode} {Number(o.amount).toLocaleString()}</dd></div>
              <div><dt className="text-xs text-ink-muted">Rate applied</dt><dd className="tabular font-semibold text-ink">× {o.rateApplied}</dd></div>
              <div><dt className="text-xs text-ink-muted">Fee</dt><dd className="tabular font-semibold text-ink">{o.currencyCode} {o.feeAmount}</dd></div>
              <div><dt className="text-xs text-ink-muted">Payout</dt><dd className="tabular font-semibold text-success">{formatMoney(o.payoutAmount, o.payoutCurrency)}</dd></div>
              <div><dt className="text-xs text-ink-muted">FX rate</dt><dd className="tabular font-semibold text-ink">1 {o.currencyCode} ≈ {Number(o.fxRate).toFixed(4)} {o.payoutCurrency}</dd></div>
              <div><dt className="text-xs text-ink-muted">Serial</dt><dd className="font-mono font-semibold text-ink">{o.serialNumber ?? "—"}</dd></div>
            </dl>
            <div className="mt-6 rounded-2xl border border-line bg-cream p-4">
              <p className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-ink-muted">
                <ShieldAlert className="size-3.5" /> Card code (restricted)
              </p>
              {code ? (
                <code className="break-all font-mono text-lg font-bold tracking-wider text-ink">{code}</code>
              ) : (
                <p className="text-sm text-ink-muted">You do not have permission to view card codes.</p>
              )}
            </div>
            {o.notes && <p className="mt-4 rounded-xl bg-info-soft px-4 py-3 text-sm text-info">Customer note: {o.notes}</p>}
            {o.rejectionReason && <p className="mt-4 rounded-xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger">Rejection reason: {o.rejectionReason}</p>}
            {!finalized && (
              <div className="mt-6 border-t border-line pt-5">
                <SellOrderReviewButtons orderId={o.id} canApprove={canApprove} />
              </div>
            )}
          </Card>
          <Card>
            <h2 className="mb-4 font-display text-lg font-semibold text-ink">Submitted images</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {images.map((img) => (
                <figure key={img.id} className="overflow-hidden rounded-2xl border border-line">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/uploads/${img.id}`} alt={img.originalName} className="h-52 w-full object-cover" />
                  <figcaption className="flex items-center justify-between px-3.5 py-2 text-xs text-ink-muted">
                    <span className="truncate">{img.originalName}</span>
                    <span className="chip bg-cream-deep text-ink-muted">{img.kind}</span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </Card>
        </div>
        <div className="space-y-5">
          <Card>
            <h2 className="font-display text-lg font-semibold text-ink">Customer</h2>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between"><dt className="text-ink-muted">Name</dt><dd className="font-semibold text-ink">{row.userName}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-muted">Email</dt><dd className="truncate pl-4 font-semibold text-ink">{row.userEmail}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-muted">Phone</dt><dd className="font-semibold text-ink">{row.userPhone ?? "—"}</dd></div>
            </dl>
            <Link href={`/admin/users/${o.userId}`} className="btn btn-outline mt-4 w-full py-2 text-xs">View customer profile</Link>
          </Card>
          <Card>
            <h2 className="mb-4 font-display text-lg font-semibold text-ink">Internal notes</h2>
            <AdminNoteForm orderId={o.id} initial={o.adminNotes ?? ""} />
          </Card>
          <Card>
            <h2 className="font-display text-lg font-semibold text-ink">Timeline</h2>
            <ol className="mt-4 space-y-4">
              {history.map((h) => (
                <li key={h.id} className="flex items-start gap-3">
                  <StatusBadge status={h.toStatus} />
                  <div>
                    {h.note && <p className="text-xs text-ink">{h.note}</p>}
                    <p className="text-[0.68rem] text-ink-muted">{formatDateTime(h.createdAt)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </div>
  );
}
