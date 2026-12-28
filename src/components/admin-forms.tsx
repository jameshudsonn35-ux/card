"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Check, Loader2, Pause, Play, Plus, RefreshCw, Star, StarOff, Trash2, X,
} from "lucide-react";
import {
  approveSellOrderAction, rejectSellOrderAction, setSellOrderStatusAction, saveSellOrderNoteAction,
  confirmDepositAction, rejectDepositAction, reviewWithdrawalAction, settleWithdrawalAction,
  setUserStatusAction, setUserRoleAction, saveCategoryAction, saveBrandAction,
  saveRateAction, toggleRateAction, addInventoryAction, toggleInventoryItemAction,
  cancelBuyOrderAction, refundBuyOrderAction, savePageAction, saveFaqAction, deleteFaqAction,
  saveTestimonialAction, deleteTestimonialAction, saveBlogPostAction, saveSettingsAction,
  refreshFxAction, staffReplyTicketAction, saveBrandCountriesAction,
} from "@/actions/admin";
import { Field } from "@/components/forms";
import { cn } from "@/components/ui";

type Result = { ok: boolean; error?: string };

function useActionRunner() {
  const [pending, start] = useTransition();
  const router = useRouter();
  return {
    pending,
    run: (fn: () => Promise<Result>, success?: string) =>
      start(async () => {
        const res = await fn();
        if (res.ok) {
          if (success) toast.success(success);
          router.refresh();
        } else toast.error(res.error ?? "Action failed.");
      }),
  };
}

export function Modal({
  open, onClose, title, children, wide,
}: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink/50 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className={cn("w-full overflow-hidden rounded-3xl bg-cream-light shadow-pop", wide ? "max-w-2xl" : "max-w-md")} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <h3 className="font-display text-lg font-semibold text-ink">{title}</h3>
          <button onClick={onClose} className="grid size-8 place-items-center rounded-full hover:bg-cream-deep"><X className="size-4" /></button>
        </div>
        <div className="max-h-[75vh] overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  );
}

function ServerForm({
  action, children, success, className, onDone,
}: {
  action: (fd: FormData) => Promise<Result>;
  children: ReactNode;
  success?: string;
  className?: string;
  onDone?: () => void;
}) {
  const { pending, run } = useActionRunner();
  return (
    <form
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        run(() => action(fd).then((r) => { if (r.ok) onDone?.(); return r; }), success);
      }}
    >
      <fieldset disabled={pending} className="contents">{children}</fieldset>
    </form>
  );
}

/* ---------- Sell order review ---------- */
export function SellOrderReviewButtons({ orderId, canApprove }: { orderId: string; canApprove: boolean }) {
  const { pending, run } = useActionRunner();
  return (
    <div className="flex flex-wrap gap-2">
      {canApprove && (
        <button disabled={pending} onClick={() => {
          if (!confirm("Approve this trade and credit the customer's wallet? This cannot be undone.")) return;
          run(() => approveSellOrderAction(orderId), "Trade approved and wallet credited.");
        }} className="btn btn-success">
          {pending && <Loader2 className="size-4 animate-spin" />} <Check className="size-4" /> Approve & pay
        </button>
      )}
      <button disabled={pending} onClick={() => {
        const note = prompt("What additional information do you need from the customer?");
        if (note) run(() => setSellOrderStatusAction(orderId, "awaiting_info", note), "Information requested.");
      }} className="btn btn-outline">Request info</button>
      <button disabled={pending} onClick={() => run(() => setSellOrderStatusAction(orderId, "verification"), "Moved to verification.")} className="btn btn-outline">Start verification</button>
      {canApprove && (
        <button disabled={pending} onClick={() => {
          const reason = prompt("Rejection reason (required — the customer will see this):");
          if (reason) run(() => rejectSellOrderAction(orderId, reason), "Trade rejected.");
        }} className="btn btn-danger">Reject</button>
      )}
    </div>
  );
}

export function AdminNoteForm({ orderId, initial }: { orderId: string; initial: string }) {
  const { pending, run } = useActionRunner();
  const [note, setNote] = useState(initial);
  return (
    <div className="space-y-2">
      <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} className="input-field resize-none text-sm" placeholder="Internal notes (never shown to the customer)…" />
      <button disabled={pending} onClick={() => run(() => saveSellOrderNoteAction(orderId, note), "Note saved.")} className="btn btn-outline px-4 py-2 text-xs">
        {pending && <Loader2 className="size-3 animate-spin" />} Save note
      </button>
    </div>
  );
}

/* ---------- Deposits ---------- */
export function DepositActions({ id, canConfirm }: { id: string; canConfirm: boolean }) {
  const { pending, run } = useActionRunner();
  return (
    <div className="flex gap-1.5">
      {canConfirm && (
        <button disabled={pending} title="Confirm manual transfer and credit wallet" onClick={() => {
          if (confirm("Confirm this manual transfer and credit the wallet?")) run(() => confirmDepositAction(id), "Deposit confirmed.");
        }} className="grid size-8 place-items-center rounded-lg bg-success-soft text-success hover:opacity-80"><Check className="size-4" /></button>
      )}
      <button disabled={pending} title="Reject" onClick={() => {
        if (confirm("Mark this deposit as failed?")) run(() => rejectDepositAction(id), "Deposit rejected.");
      }} className="grid size-8 place-items-center rounded-lg bg-danger-soft text-danger hover:opacity-80"><X className="size-4" /></button>
    </div>
  );
}

/* ---------- Withdrawals ---------- */
export function WithdrawalActions({ id, status, canApprove, canExecute }: { id: string; status: string; canApprove: boolean; canExecute: boolean }) {
  const { pending, run } = useActionRunner();
  return (
    <div className="flex flex-wrap gap-1.5">
      {canApprove && ["pending", "under_review"].includes(status) && (
        <>
          <button disabled={pending} onClick={() => run(() => reviewWithdrawalAction(id, "approve"), "Approved for payout.")} className="btn btn-success px-3.5 py-1.5 text-xs">Approve</button>
          <button disabled={pending} onClick={() => {
            const reason = prompt("Decline reason:");
            if (reason) run(() => reviewWithdrawalAction(id, "reject", reason), "Declined and funds released.");
          }} className="btn btn-danger px-3.5 py-1.5 text-xs">Decline</button>
        </>
      )}
      {canExecute && ["approved", "processing"].includes(status) && (
        <button disabled={pending} onClick={() => {
          const ref = prompt("Provider/bank reference (optional):") ?? "";
          run(() => settleWithdrawalAction(id, ref), "Payout settled.");
        }} className="btn btn-primary px-3.5 py-1.5 text-xs">Mark paid</button>
      )}
      {pending && <Loader2 className="size-4 animate-spin text-ink-muted" />}
    </div>
  );
}

/* ---------- Users ---------- */
export function UserActions({ id, status }: { id: string; status: string }) {
  const { pending, run } = useActionRunner();
  return (
    <button
      disabled={pending}
      onClick={() => {
        const next = status === "active" ? "suspended" : "active";
        if (confirm(`${status === "active" ? "Suspend" : "Reactivate"} this account?`))
          run(() => setUserStatusAction(id, next as "active" | "suspended"), "Updated.");
      }}
      className={cn("btn px-3.5 py-1.5 text-xs", status === "active" ? "btn-danger" : "btn-success")}
    >
      {pending && <Loader2 className="size-3 animate-spin" />}
      {status === "active" ? "Suspend" : "Reactivate"}
    </button>
  );
}

export function RoleSelect({ id, role, isSuper }: { id: string; role: string; isSuper: boolean }) {
  const { pending, run } = useActionRunner();
  if (!isSuper) return <span className="text-sm capitalize text-ink">{role.replace(/_/g, " ")}</span>;
  return (
    <select
      defaultValue={role}
      disabled={pending}
      onChange={(e) => run(() => setUserRoleAction(id, e.target.value), "Role updated.")}
      className="rounded-lg border border-line bg-cream-light px-2.5 py-1.5 text-xs font-semibold capitalize"
    >
      {["customer", "admin", "support", "finance", "verifier", "auditor"].map((r) => (
        <option key={r} value={r}>{r}</option>
      ))}
    </select>
  );
}

/* ---------- Catalog ---------- */
export function CategoryModal({ categories }: { categories: { id: string; name: string; description: string | null; color: string; active: boolean }[] }) {
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<(typeof categories)[0] | null>(null);
  return (
    <>
      <button onClick={() => { setEdit(null); setOpen(true); }} className="btn btn-primary"><Plus className="size-4" /> Add category</button>
      <div className="flex flex-wrap gap-2">
        {categories.map((c) => (
          <button key={c.id} onClick={() => { setEdit(c); setOpen(true); }} className="chip bg-cream-deep text-ink hover:bg-cream-dark">
            <span className="size-2 rounded-full" style={{ background: c.color }} />{c.name}{!c.active && " (off)"}
          </button>
        ))}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title={edit ? "Edit category" : "New category"}>
        <ServerForm action={saveCategoryAction} success="Category saved." onDone={() => setOpen(false)} className="space-y-4">
          <input type="hidden" name="id" value={edit?.id ?? ""} />
          <Field label="Name" required><input name="name" defaultValue={edit?.name} className="input-field" required /></Field>
          <Field label="Description"><input name="description" defaultValue={edit?.description ?? ""} className="input-field" /></Field>
          <Field label="Color"><input type="color" name="color" defaultValue={edit?.color ?? "#191916"} className="h-11 w-full cursor-pointer rounded-xl border border-line" /></Field>
          <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" name="active" defaultChecked={edit?.active ?? true} className="size-4 accent-[#191916]" /> Active</label>
          <button className="btn btn-primary w-full">Save category</button>
        </ServerForm>
      </Modal>
    </>
  );
}

export function BrandModal({
  categories, brand,
}: {
  categories: { id: string; name: string }[];
  brand?: { id: string; categoryId: string; name: string; color: string; textColor: string; imageUrl: string | null; description: string | null; buyEnabled: boolean; sellEnabled: boolean; active: boolean };
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className={brand ? "btn btn-ghost px-3 py-1.5 text-xs" : "btn btn-primary"}>
        {brand ? "Edit" : <><Plus className="size-4" /> Add brand</>}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={brand ? `Edit ${brand.name}` : "New brand"}>
        <ServerForm action={saveBrandAction} success="Brand saved." onDone={() => setOpen(false)} className="space-y-4">
          <input type="hidden" name="id" value={brand?.id ?? ""} />
          <Field label="Category" required>
            <select name="categoryId" defaultValue={brand?.categoryId} className="input-field" required>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Name" required><input name="name" defaultValue={brand?.name} className="input-field" required /></Field>
          <Field label="Logo image URL">
            <input name="imageUrl" type="text" defaultValue={brand?.imageUrl ?? ""} placeholder="https://… or /brands/logo.svg" className="input-field" />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Brand color"><input type="color" name="color" defaultValue={brand?.color ?? "#191916"} className="h-11 w-full cursor-pointer rounded-xl border border-line" /></Field>
            <Field label="Text color"><input type="color" name="textColor" defaultValue={brand?.textColor ?? "#FFFFFF"} className="h-11 w-full cursor-pointer rounded-xl border border-line" /></Field>
          </div>
          <Field label="Description"><input name="description" defaultValue={brand?.description ?? ""} className="input-field" /></Field>
          <div className="flex gap-5">
            <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" name="buyEnabled" defaultChecked={brand?.buyEnabled ?? true} className="size-4 accent-[#191916]" /> Buy</label>
            <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" name="sellEnabled" defaultChecked={brand?.sellEnabled ?? true} className="size-4 accent-[#191916]" /> Sell</label>
            <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" name="active" defaultChecked={brand?.active ?? true} className="size-4 accent-[#191916]" /> Active</label>
          </div>
          <button className="btn btn-primary w-full">Save brand</button>
        </ServerForm>
      </Modal>
    </>
  );
}

export function BrandCountriesModal({
  brandId, brandName, countries, current,
}: {
  brandId: string;
  brandName: string;
  countries: { id: number; name: string }[];
  current: { countryId: number; denominations: number[]; active: boolean }[];
}) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState(current);
  const { pending, run } = useActionRunner();
  return (
    <>
      <button onClick={() => setOpen(true)} className="btn btn-ghost px-3 py-1.5 text-xs">Countries ({rows.length})</button>
      <Modal open={open} onClose={() => setOpen(false)} title={`${brandName} — countries & denominations`} wide>
        <div className="space-y-3">
          {countries.map((c) => {
            const row = rows.find((r) => r.countryId === c.id);
            return (
              <div key={c.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3.5">
                <label className="flex min-w-36 items-center gap-2 text-sm font-semibold">
                  <input
                    type="checkbox" checked={!!row} className="size-4 accent-[#191916]"
                    onChange={(e) => {
                      setRows((prev) => e.target.checked
                        ? [...prev, { countryId: c.id, denominations: [10, 25, 50, 100], active: true }]
                        : prev.filter((r) => r.countryId !== c.id));
                    }}
                  />
                  {c.name}
                </label>
                {row && (
                  <input
                    className="input-field flex-1 py-2 text-xs"
                    value={row.denominations.join(", ")}
                    placeholder="10, 25, 50, 100"
                    onChange={(e) => {
                      const denoms = e.target.value.split(",").map((s) => Number(s.trim())).filter((n) => n > 0);
                      setRows((prev) => prev.map((r) => r.countryId === c.id ? { ...r, denominations: denoms } : r));
                    }}
                  />
                )}
              </div>
            );
          })}
          <button
            disabled={pending}
            onClick={() => run(() => saveBrandCountriesAction(brandId, rows), "Saved.")}
            className="btn btn-primary w-full"
          >
            {pending && <Loader2 className="size-4 animate-spin" />} Save availability
          </button>
        </div>
      </Modal>
    </>
  );
}

/* ---------- Rates ---------- */
export function RateModal({
  brands, countries, currencies, rate,
}: {
  brands: { id: string; name: string }[];
  countries: { id: number; name: string; defaultCurrency: string }[];
  currencies: string[];
  rate?: {
    id: string; brandId: string; countryId: number; format: string; currencyCode: string;
    minAmount: string; maxAmount: string; sellRate: string; buyRate: string; flatFee: string; active: boolean;
  };
}) {
  const [open, setOpen] = useState(false);
  const [countryId, setCountryId] = useState(String(rate?.countryId ?? countries[0]?.id ?? ""));
  const country = countries.find((c) => String(c.id) === countryId);
  return (
    <>
      <button onClick={() => setOpen(true)} className={rate ? "btn btn-ghost px-3 py-1.5 text-xs" : "btn btn-primary"}>
        {rate ? "Edit" : <><Plus className="size-4" /> New rate</>}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={rate ? "Edit rate" : "Create rate"}>
        <ServerForm action={saveRateAction} success="Rate saved & history recorded." onDone={() => setOpen(false)} className="space-y-4">
          <input type="hidden" name="id" value={rate?.id ?? ""} />
          <Field label="Brand" required>
            <select name="brandId" defaultValue={rate?.brandId} className="input-field" required>
              {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Country" required>
              <select name="countryId" value={countryId} onChange={(e) => setCountryId(e.target.value)} className="input-field" required>
                {countries.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Format" required>
              <select name="format" defaultValue={rate?.format ?? "ecode"} className="input-field" required>
                <option value="ecode">E-code</option>
                <option value="physical">Physical</option>
              </select>
            </Field>
          </div>
          <Field label="Currency">
            <input name="currencyCode" defaultValue={rate?.currencyCode ?? country?.defaultCurrency ?? "USD"} className="input-field uppercase" required maxLength={3} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Min amount"><input type="number" name="minAmount" defaultValue={rate?.minAmount ?? "5"} className="input-field" required min="0" step="0.01" /></Field>
            <Field label="Max amount"><input type="number" name="maxAmount" defaultValue={rate?.maxAmount ?? "1000"} className="input-field" required min="1" step="0.01" /></Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Sell rate (we pay ×)" hint="0.85 = 85% of face value">
              <input type="number" name="sellRate" defaultValue={rate?.sellRate ?? "0.80"} className="input-field" required min="0.1" max="1.5" step="0.0001" />
            </Field>
            <Field label="Buy rate (user pays ×)" hint="1.04 = 104% of face value">
              <input type="number" name="buyRate" defaultValue={rate?.buyRate ?? "1.04"} className="input-field" required min="0.5" max="2" step="0.0001" />
            </Field>
          </div>
          <Field label="Flat fee"><input type="number" name="flatFee" defaultValue={rate?.flatFee ?? "0"} className="input-field" min="0" step="0.01" /></Field>
          <Field label="Change reason"><input name="reason" className="input-field" placeholder="e.g. Market adjustment" /></Field>
          <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" name="active" defaultChecked={rate?.active ?? true} className="size-4 accent-[#191916]" /> Active</label>
          <button className="btn btn-primary w-full">Save rate</button>
        </ServerForm>
      </Modal>
    </>
  );
}

export function ToggleRateButton({ id, active }: { id: string; active: boolean }) {
  const { pending, run } = useActionRunner();
  return (
    <button disabled={pending} onClick={() => run(() => toggleRateAction(id), active ? "Paused." : "Activated.")}
      className={cn("btn px-3 py-1.5 text-xs", active ? "btn-outline" : "btn-success")}>
      {pending ? <Loader2 className="size-3 animate-spin" /> : active ? <Pause className="size-3" /> : <Play className="size-3" />}
      {active ? "Pause" : "Activate"}
    </button>
  );
}

/* ---------- Inventory ---------- */
export function InventoryForm({
  brands, countries,
}: {
  brands: { id: string; name: string }[];
  countries: { id: number; name: string; defaultCurrency: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [countryId, setCountryId] = useState(String(countries[0]?.id ?? ""));
  const country = countries.find((c) => String(c.id) === countryId);
  return (
    <>
      <button onClick={() => setOpen(true)} className="btn btn-primary"><Plus className="size-4" /> Add codes</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Add gift card inventory">
        <ServerForm action={addInventoryAction} success="Inventory added." onDone={() => setOpen(false)} className="space-y-4">
          <Field label="Brand" required>
            <select name="brandId" className="input-field" required>
              {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Country" required>
              <select name="countryId" value={countryId} onChange={(e) => setCountryId(e.target.value)} className="input-field" required>
                {countries.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Denomination" required>
              <input type="number" name="denomination" className="input-field" required min="1" step="0.01" placeholder="50" />
            </Field>
          </div>
          <Field label="Currency"><input name="currencyCode" defaultValue={country?.defaultCurrency ?? "USD"} className="input-field uppercase" required maxLength={3} /></Field>
          <Field label="Codes (one per line)" hint="Format: CODE or CODE, PIN">
            <textarea name="codes" rows={5} className="input-field resize-none font-mono text-sm" placeholder={"AMZN-XXXX-XXXX, 1234\nAMZN-YYYY-YYYY"} required />
          </Field>
          <button className="btn btn-primary w-full">Encrypt & add</button>
        </ServerForm>
      </Modal>
    </>
  );
}

export function InventoryToggle({ id, status }: { id: string; status: string }) {
  const { pending, run } = useActionRunner();
  if (status === "sold") return null;
  return (
    <button disabled={pending} onClick={() => run(() => toggleInventoryItemAction(id), "Updated.")}
      className="btn btn-ghost px-3 py-1.5 text-xs">
      {pending && <Loader2 className="size-3 animate-spin" />}
      {status === "disabled" ? "Enable" : "Disable"}
    </button>
  );
}

/* ---------- Buy orders ---------- */
export function BuyOrderActions({ id, status }: { id: string; status: string }) {
  const { pending, run } = useActionRunner();
  return (
    <div className="flex gap-1.5">
      {status === "pending" && (
        <button disabled={pending} onClick={() => {
          if (confirm("Cancel this unpaid order?")) run(() => cancelBuyOrderAction(id), "Cancelled.");
        }} className="btn btn-outline px-3 py-1.5 text-xs">Cancel</button>
      )}
      {status === "fulfilled" && (
        <button disabled={pending} onClick={() => {
          if (confirm("Refund this order to the customer's wallet? The code will be disabled.")) run(() => refundBuyOrderAction(id), "Refunded.");
        }} className="btn btn-danger px-3 py-1.5 text-xs">Refund</button>
      )}
    </div>
  );
}

/* ---------- Support ---------- */
export function StaffTicketReply({ ticketId, status }: { ticketId: string; status: string }) {
  const { pending, run } = useActionRunner();
  const [body, setBody] = useState("");
  const [internal, setInternal] = useState(false);
  return (
    <div className="space-y-3">
      <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} className="input-field resize-none" placeholder={internal ? "Internal note (staff only)…" : "Reply to customer…"} />
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-xs font-medium text-ink-muted">
          <input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} className="size-4 accent-[#191916]" />
          Internal note
        </label>
        <div className="ml-auto flex gap-2">
          {["in_progress", "waiting_user", "resolved", "closed"].map((s) => (
            <button key={s} disabled={pending}
              onClick={() => run(() => staffReplyTicketAction(ticketId, body, true, s), "Status updated.")}
              className={cn("btn px-3 py-1.5 text-xs capitalize", status === s ? "btn-primary" : "btn-outline")}>
              {s.replace(/_/g, " ")}
            </button>
          ))}
          <button disabled={pending || body.trim().length < 2}
            onClick={() => run(() => staffReplyTicketAction(ticketId, body, internal), internal ? "Note added." : "Reply sent.")}
            className="btn btn-primary px-4 py-1.5 text-xs">
            {pending && <Loader2 className="size-3 animate-spin" />} {internal ? "Add note" : "Send reply"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Content ---------- */
export function TestimonialActions({ id, approved, featured }: { id: string; approved: boolean; featured: boolean }) {
  const { pending, run } = useActionRunner();
  return (
    <div className="flex gap-1.5">
      <button disabled={pending} title={approved ? "Unpublish" : "Approve"}
        onClick={() => run(() => saveTestimonialAction(id, { approved: !approved }), "Updated.")}
        className={cn("grid size-8 place-items-center rounded-lg", approved ? "bg-success-soft text-success" : "bg-cream-deep text-ink-muted")}>
        <Check className="size-4" />
      </button>
      <button disabled={pending} title={featured ? "Unfeature" : "Feature"}
        onClick={() => run(() => saveTestimonialAction(id, { featured: !featured }), "Updated.")}
        className={cn("grid size-8 place-items-center rounded-lg", featured ? "bg-warning-soft text-warning" : "bg-cream-deep text-ink-muted")}>
        {featured ? <Star className="size-4" /> : <StarOff className="size-4" />}
      </button>
      <button disabled={pending} title="Delete"
        onClick={() => { if (confirm("Delete this testimonial?")) run(() => deleteTestimonialAction(id), "Deleted."); }}
        className="grid size-8 place-items-center rounded-lg bg-danger-soft text-danger">
        <Trash2 className="size-4" />
      </button>
    </div>
  );
}

export function PageEditor({ page }: { page: { slug: string; title: string; body: string; status: string } }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className="btn btn-outline px-3.5 py-1.5 text-xs">Edit</button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Edit: ${page.title}`} wide>
        <ServerForm action={savePageAction} success="Page saved." onDone={() => setOpen(false)} className="space-y-4">
          <input type="hidden" name="slug" value={page.slug} />
          <Field label="Title"><input name="title" defaultValue={page.title} className="input-field" required /></Field>
          <Field label="Body" hint="Blank lines separate paragraphs. UPPERCASE or numbered lines become headings.">
            <textarea name="body" rows={14} defaultValue={page.body} className="input-field resize-none font-mono text-xs" required />
          </Field>
          <Field label="Status">
            <select name="status" defaultValue={page.status} className="input-field">
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
          </Field>
          <button className="btn btn-primary w-full">Save page</button>
        </ServerForm>
      </Modal>
    </>
  );
}

export function FaqForm({ faq }: { faq?: { id: string; question: string; answer: string; category: string; active: boolean } }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className={faq ? "btn btn-ghost px-3 py-1.5 text-xs" : "btn btn-primary"}>
        {faq ? "Edit" : <><Plus className="size-4" /> Add FAQ</>}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={faq ? "Edit FAQ" : "New FAQ"}>
        <ServerForm action={saveFaqAction} success="FAQ saved." onDone={() => setOpen(false)} className="space-y-4">
          <input type="hidden" name="id" value={faq?.id ?? ""} />
          <Field label="Category"><input name="category" defaultValue={faq?.category ?? "General"} className="input-field" /></Field>
          <Field label="Question" required><input name="question" defaultValue={faq?.question} className="input-field" required /></Field>
          <Field label="Answer" required><textarea name="answer" rows={4} defaultValue={faq?.answer} className="input-field resize-none" required /></Field>
          <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" name="active" defaultChecked={faq?.active ?? true} className="size-4 accent-[#191916]" /> Visible</label>
          <button className="btn btn-primary w-full">Save FAQ</button>
        </ServerForm>
      </Modal>
    </>
  );
}

export function FaqDelete({ id }: { id: string }) {
  const { pending, run } = useActionRunner();
  return (
    <button disabled={pending} onClick={() => { if (confirm("Delete FAQ?")) run(() => deleteFaqAction(id), "Deleted."); }}
      className="grid size-8 place-items-center rounded-lg text-danger hover:bg-danger-soft"><Trash2 className="size-4" /></button>
  );
}

export function BlogForm({ post }: { post?: { id: string; title: string; excerpt: string | null; body: string; coverImageUrl: string; published: boolean } }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className={post ? "btn btn-ghost px-3 py-1.5 text-xs" : "btn btn-primary"}>
        {post ? "Edit" : <><Plus className="size-4" /> New post</>}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={post ? "Edit post" : "New post"} wide>
        <ServerForm action={saveBlogPostAction} success="Post saved." onDone={() => setOpen(false)} className="space-y-4">
          <input type="hidden" name="id" value={post?.id ?? ""} />
          <Field label="Title" required><input name="title" defaultValue={post?.title} className="input-field" required /></Field>
          <Field label="Excerpt"><input name="excerpt" defaultValue={post?.excerpt ?? ""} className="input-field" /></Field>
          <Field label="Cover image URL"><input type="url" name="coverImageUrl" defaultValue={post?.coverImageUrl ?? ""} placeholder="https://images.unsplash.com/…" className="input-field" required /></Field>
          <Field label="Body"><textarea name="body" rows={10} defaultValue={post?.body} className="input-field resize-none" required /></Field>
          <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" name="published" defaultChecked={post?.published ?? false} className="size-4 accent-[#191916]" /> Published</label>
          <button className="btn btn-primary w-full">Save post</button>
        </ServerForm>
      </Modal>
    </>
  );
}

/* ---------- Settings ---------- */
function settingsLabel(key: string): string {
  const match = /^payment_(paystack|nowpayments|flutterwave|monnify)_(status|min_amount|max_amount|currencies)$/.exec(key);
  const referralLabels: Record<string, string> = {
    referral_min_qualifying: "referral qualifying trade minimum (default currency)",
    referral_reward_flat: "referral flat reward (default currency)",
    referral_reward_percent: "referral reward percentage",
    referral_reward_cap: "referral maximum reward (default currency)",
  };
  if (!match) return referralLabels[key] ?? key.replace(/_/g, " ");

  const provider = match[1] === "paystack"
    ? "Paystack"
    : match[1] === "nowpayments"
      ? "NOWPayments"
      : match[1] === "flutterwave"
        ? "Flutterwave"
        : "Monnify";
  const field = match[2] === "status"
    ? "status"
    : match[2] === "min_amount"
      ? "minimum deposit (wallet currency)"
      : match[2] === "max_amount"
        ? "maximum deposit (wallet currency)"
        : "allowed payment currencies (comma-separated)";
  return `${provider} ${field}`;
}

export function SettingsForm({ groups }: { groups: Record<string, { key: string; value: string }[]> }) {
  const { pending, run } = useActionRunner();
  return (
    <form
      className="space-y-8"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const entries: { key: string; value: string; group: string }[] = [];
        for (const [group, rows] of Object.entries(groups)) {
          for (const row of rows) {
            entries.push({ key: row.key, value: String(fd.get(row.key) ?? row.value), group });
          }
        }
        run(() => saveSettingsAction(entries), "Settings saved.");
      }}
    >
      {Object.entries(groups).map(([group, rows]) => (
        <div key={group}>
          <h3 className="mb-4 text-xs font-bold uppercase tracking-[0.16em] text-ink-muted">{group}</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            {rows.map((row) => (
              <Field key={row.key} label={settingsLabel(row.key)}>
                {/^payment_(paystack|nowpayments|flutterwave|monnify)_status$/.test(row.key) ? (
                  <select name={row.key} defaultValue={row.value} className="input-field">
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                ) : (
                  <input
                    name={row.key}
                    type={/^payment_(paystack|nowpayments|flutterwave|monnify)_(min|max)_amount$/.test(row.key) || /^referral_(min_qualifying|reward_(flat|percent|cap))$/.test(row.key) ? "number" : "text"}
                    min={row.key.startsWith("referral_") ? "0" : "0.01"}
                    step="0.01"
                    defaultValue={row.value}
                    className="input-field"
                  />
                )}
              </Field>
            ))}
          </div>
        </div>
      ))}
      <button disabled={pending} className="btn btn-primary">
        {pending && <Loader2 className="size-4 animate-spin" />} Save all settings
      </button>
    </form>
  );
}

export function FxRefreshButton() {
  const { pending, run } = useActionRunner();
  return (
    <button disabled={pending} onClick={() => run(() => refreshFxAction(), "FX rates refreshed from Exchange Rate API.")}
      className="btn btn-outline">
      {pending ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />} Refresh FX rates
    </button>
  );
}
