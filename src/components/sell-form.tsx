"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft, ArrowRight, Check, ImagePlus, Loader2, ShieldCheck, Upload, X,
} from "lucide-react";
import { cn, DarkPanel } from "@/components/ui";
import { BrandMark, Flag } from "@/components/brand";
import { getQuoteAction, submitSellOrderAction } from "@/actions/trade";
import type { CalcBrand, CalcCountry } from "@/components/calculator";

type Quote = Awaited<ReturnType<typeof getQuoteAction>>;

const STEPS = ["Brand", "Country & type", "Amount", "Card details", "Images", "Review"];

export function SellForm({
  brands, brandCountries, categories, preselectedBrand, preferredCurrency,
}: {
  brands: CalcBrand[];
  brandCountries: Record<string, CalcCountry[]>;
  categories: { id: string; name: string }[];
  preselectedBrand?: string;
  preferredCurrency: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState(preselectedBrand ? 1 : 0);
  const [categoryId, setCategoryId] = useState("");
  const [brandId, setBrandId] = useState(preselectedBrand ?? "");
  const [countryId, setCountryId] = useState("");
  const [format, setFormat] = useState<"physical" | "ecode">("ecode");
  const [amount, setAmount] = useState("");
  const [cardCode, setCardCode] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [receipt, setReceipt] = useState<File | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoting, startQuote] = useTransition();
  const [submitting, startSubmit] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  const countries = useMemo(() => brandCountries[brandId] ?? [], [brandId, brandCountries]);
  const brand = brands.find((b) => b.id === brandId);
  const country = countries.find((c) => String(c.id) === countryId);
  const visibleBrands = categoryId ? brands.filter((b) => b.categoryId === categoryId) : brands;

  useEffect(() => {
    if (countries.length && !countries.find((c) => String(c.id) === countryId)) {
      setCountryId(String(countries[0]?.id ?? ""));
    }
  }, [brandId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!brandId || !countryId || !amount || Number(amount) <= 0) { setQuote(null); return; }
    const t = setTimeout(() => {
      startQuote(async () => {
        setQuote(await getQuoteAction({
          brandId, countryId: Number(countryId), format, amount, direction: "sell", displayCurrency: preferredCurrency,
        }));
      });
    }, 350);
    return () => clearTimeout(t);
  }, [brandId, countryId, format, amount, preferredCurrency]);

  const payoutCurrency = quote?.convertedCurrency ?? preferredCurrency;
  const payoutAmount = quote?.convertedAmount;

  const canContinue = [
    !!brandId,
    !!countryId && !!format,
    !!amount && Number(amount) > 0 && quote?.available === true,
    format === "ecode" ? cardCode.trim().length >= 4 : true,
    format === "physical" ? !!image : true,
    true,
  ][step];

  function submit() {
    if (!brandId || !countryId || (format === "physical" && !image)) return;
    const fd = new FormData();
    fd.set("brandId", brandId);
    fd.set("countryId", countryId);
    fd.set("format", format);
    fd.set("amount", amount);
    fd.set("cardCode", cardCode);
    fd.set("serialNumber", serialNumber);
    fd.set("notes", notes);
    if (image && format === "physical") fd.set("image", image);
    if (receipt) fd.set("receipt", receipt);
    startSubmit(async () => {
      const res = await submitSellOrderAction(fd);
      if (res.ok) {
        toast.success(`Trade ${res.reference} submitted for verification.`);
        router.push("/dashboard/sell/orders");
      } else {
        toast.error(res.error ?? "Submission failed.");
      }
    });
  }

  return (
    <div className="card-surface overflow-hidden">
      {/* Stepper */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-line px-5 py-4 sm:gap-2 sm:px-7">
        {STEPS.map((label, i) => (
          <div key={label} className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <span className={cn(
              "grid size-7 place-items-center rounded-full text-[0.7rem] font-bold transition-all",
              i < step ? "bg-success text-white" : i === step ? "bg-ink text-cream" : "bg-cream-deep text-ink-muted",
            )}>
              {i < step ? <Check className="size-3.5" /> : i + 1}
            </span>
            <span className={cn("hidden text-xs font-semibold sm:block", i === step ? "text-ink" : "text-ink-muted")}>{label}</span>
            {i < STEPS.length - 1 && <span className="h-px w-4 bg-line sm:w-6" />}
          </div>
        ))}
      </div>

      <div className="p-5 sm:p-8">
        {/* STEP 1: category + brand */}
        {step === 0 && (
          <div>
            <div className="mb-5 flex gap-2 overflow-x-auto pb-2">
              <button
                type="button"
                onClick={() => setCategoryId("")}
                aria-pressed={!categoryId}
                className={cn(
                  "shrink-0 rounded-xl border px-4 py-2 text-xs font-semibold transition-all",
                  !categoryId
                    ? "border-primary bg-primary text-white shadow-sm"
                    : "border-line bg-cream-light text-ink-soft hover:border-primary/40 hover:text-ink",
                )}
              >
                All brands
              </button>
              {categories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategoryId(c.id)}
                  aria-pressed={categoryId === c.id}
                  className={cn(
                    "shrink-0 rounded-xl border px-4 py-2 text-xs font-semibold transition-all",
                    categoryId === c.id
                      ? "border-primary bg-primary text-white shadow-sm"
                      : "border-line bg-cream-light text-ink-soft hover:border-primary/40 hover:text-ink",
                  )}
                >
                  {c.name}
                </button>
              ))}
            </div>
            <div className="grid max-h-[390px] grid-cols-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
              {visibleBrands.map((b) => (
                <button
                  key={b.id}
                  onClick={() => { setBrandId(b.id); setStep(1); }}
                  className={cn(
                    "group relative flex min-h-[150px] flex-col items-start overflow-hidden rounded-2xl border p-4 text-left transition-all",
                    brandId === b.id
                      ? "border-primary bg-primary/[0.06] shadow-card"
                      : "border-line bg-cream-light hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-card",
                  )}
                >
                  <span className="pointer-events-none absolute -right-10 -top-12 size-28 rounded-full bg-primary/10 blur-2xl" />
                  <div className="relative flex w-full items-start justify-between gap-3">
                    <BrandMark
                      name={b.name}
                      color={b.color}
                      textColor={b.textColor}
                      imageUrl={b.imageUrl}
                      size="md"
                      fallbackLabel="initials"
                    />
                    <span className={cn(
                      "grid size-7 place-items-center rounded-full border transition-colors",
                      brandId === b.id ? "border-primary bg-primary text-white" : "border-line text-ink-muted",
                    )}>
                      <ArrowRight className="size-3.5" />
                    </span>
                  </div>
                  <span className="relative mt-4 truncate text-sm font-semibold text-ink">{b.name}</span>
                  <span className="relative mt-1 text-xs text-ink-muted">{b.categoryName}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* STEP 2: country + format */}
        {step === 1 && (
          <div className="space-y-6">
            <div>
              <p className="mb-3 text-sm font-semibold text-ink">Issuing country</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {countries.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setCountryId(String(c.id))}
                    className={cn(
                      "flex items-center gap-3 rounded-2xl border p-4 text-left transition-all",
                      String(c.id) === countryId ? "border-ink bg-cream shadow-card" : "border-line bg-cream-light hover:border-ink",
                    )}
                  >
                    <Flag iso2={c.iso2} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-ink">{c.name}</span>
                      <span className="text-xs text-ink-muted">{c.currency}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-3 text-sm font-semibold text-ink">Card format</p>
              <div className="grid grid-cols-2 gap-3">
                {(["ecode", "physical"] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setFormat(f)}
                    className={cn(
                      "rounded-2xl border p-5 text-left transition-all",
                      format === f ? "border-ink bg-cream shadow-card" : "border-line bg-cream-light hover:border-ink",
                    )}
                  >
                    <p className="font-display text-lg font-semibold text-ink">{f === "ecode" ? "E-code" : "Physical card"}</p>
                    <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                      {f === "ecode" ? "Digital code delivered by email or app. Requires the code itself." : "Plastic card in hand. Requires clear photos of the card."}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: amount + live quote */}
        {step === 2 && (
          <div className="grid gap-6 lg:grid-cols-2">
            <div>
              <p className="mb-1.5 text-sm font-semibold text-ink">Gift card balance ({country?.currency ?? ""})</p>
              <input
                type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)}
                className="input-field py-4 text-2xl font-bold tabular" placeholder="100"
              />
              {quote && !quote.available && (
                <p className="mt-3 rounded-xl bg-warning-soft px-4 py-3 text-sm font-medium text-warning">{quote.reason}</p>
              )}
            </div>
            <DarkPanel className="rounded-2xl p-6">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-cream/50">Your payout estimate</p>
                {quoting && <Loader2 className="size-4 animate-spin text-cream/60" />}
              </div>
              {quote?.available && payoutAmount !== null && payoutAmount !== undefined ? (
                <div className="animate-fade-up">
                  <p className="mt-3 font-display text-4xl font-semibold tabular text-cream">
                    {payoutCurrency} {Number(payoutAmount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                  <p className="mt-1 text-xs text-cream/55">Estimated in your {preferredCurrency} wallet currency</p>
                  <dl className="mt-4 space-y-2 text-sm">
                    <div className="flex justify-between"><dt className="text-cream/55">Balance</dt><dd className="tabular">{quote.faceCurrency} {quote.faceAmount}</dd></div>
                    <div className="flex justify-between"><dt className="text-cream/55">Rate</dt><dd className="tabular">× {quote.appliedRate}</dd></div>
                    <div className="flex justify-between"><dt className="text-cream/55">Fee</dt><dd className="tabular">{quote.faceCurrency} {quote.fee}</dd></div>
                  </dl>
                  <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-cream/50">
                    <ShieldCheck className="mt-0.5 size-3.5 shrink-0" /> This rate is locked to your trade at submission.
                  </p>
                </div>
              ) : (
                <p className="mt-6 text-sm text-cream/60">
                  {quote?.available
                    ? "Currency conversion is temporarily unavailable. Please try again later."
                    : "Enter your card balance to see the live payout."}
                </p>
              )}
            </DarkPanel>
          </div>
        )}

        {/* STEP 4: card details */}
        {step === 3 && (
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-ink">
                Gift card code {format === "ecode" && <span className="text-danger">*</span>}
              </span>
              <input value={cardCode} onChange={(e) => setCardCode(e.target.value)} className="input-field font-mono" placeholder="XXXX-XXXX-XXXX" />
              <span className="mt-1 block text-xs text-ink-muted">Encrypted on submission. Never shown to other users.</span>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-ink">Serial number (if visible)</span>
              <input value={serialNumber} onChange={(e) => setSerialNumber(e.target.value)} className="input-field font-mono" placeholder="Optional" />
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-sm font-semibold text-ink">Additional notes</span>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className="input-field resize-none" placeholder="Anything our verification team should know…" />
            </label>
          </div>
        )}

        {/* STEP 5: images */}
        {step === 4 && (
          <div className="grid gap-5 sm:grid-cols-2">
            {(format === "physical"
              ? [
                  { label: "Gift card image", required: true, file: image, setFile: setImage },
                  { label: "Receipt / proof of purchase", required: false, file: receipt, setFile: setReceipt },
                ]
              : [
                  { label: "Receipt / proof of purchase", required: false, file: receipt, setFile: setReceipt },
                ]
            ).map((slot) => (
              <label
                key={slot.label}
                className={cn(
                  "flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors",
                  slot.file ? "border-success bg-success-soft/40" : "border-line bg-cream hover:border-ink",
                )}
              >
                <input
                  ref={slot.required ? fileRef : undefined}
                  type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
                  required={slot.required}
                  onChange={(e) => slot.setFile(e.target.files?.[0] ?? null)}
                />
                {slot.file ? (
                  <>
                    <Check className="size-7 text-success" />
                    <p className="mt-2 max-w-full truncate text-sm font-semibold text-ink">{slot.file.name}</p>
                    <p className="text-xs text-ink-muted">{(slot.file.size / 1024).toFixed(0)} KB · click to replace</p>
                  </>
                ) : (
                  <>
                    <ImagePlus className="size-7 text-ink-muted" />
                    <p className="mt-2 text-sm font-semibold text-ink">{slot.label} {slot.required && <span className="text-danger">*</span>}</p>
                    <p className="text-xs text-ink-muted">JPG, PNG or WebP · max 5MB</p>
                  </>
                )}
              </label>
            ))}
          </div>
        )}

        {/* STEP 6: review */}
        {step === 5 && brand && country && quote?.available && (
          <div className="space-y-5">
            <div className="flex items-center gap-4 rounded-2xl border border-line bg-cream p-5">
              <BrandMark name={brand.name} color={brand.color} textColor={brand.textColor} imageUrl={brand.imageUrl} size="md" />
              <div className="flex-1">
                <p className="font-display text-lg font-semibold text-ink">{brand.name}</p>
                <p className="text-xs text-ink-muted">{country.name} · {format === "ecode" ? "E-code" : "Physical"}</p>
              </div>
              <Flag iso2={country.iso2} />
            </div>
            <dl className="grid gap-3 rounded-2xl border border-line bg-cream p-5 text-sm sm:grid-cols-2">
              <div><dt className="text-xs text-ink-muted">Balance</dt><dd className="tabular font-semibold text-ink">{quote.faceCurrency} {quote.faceAmount}</dd></div>
              <div><dt className="text-xs text-ink-muted">Rate applied</dt><dd className="tabular font-semibold text-ink">× {quote.appliedRate}</dd></div>
              <div><dt className="text-xs text-ink-muted">Fee</dt><dd className="tabular font-semibold text-ink">{quote.faceCurrency} {quote.fee}</dd></div>
              <div><dt className="text-xs text-ink-muted">Card code</dt><dd className="font-mono font-semibold text-ink">{cardCode ? `${cardCode.slice(0, 3)}••••••` : "—"}</dd></div>
              <div><dt className="text-xs text-ink-muted">Card image</dt><dd className="font-semibold text-ink">{image?.name}</dd></div>
              {receipt && <div><dt className="text-xs text-ink-muted">Receipt</dt><dd className="font-semibold text-ink">{receipt.name}</dd></div>}
            </dl>
            <DarkPanel
              className="rounded-2xl p-5"
              contentClassName="flex items-center justify-between"
            >
              <span className="text-sm text-cream/60">You receive on approval</span>
              <span className="font-display text-3xl font-semibold tabular text-cream">
                {payoutAmount !== null && payoutAmount !== undefined
                  ? `${payoutCurrency} ${Number(payoutAmount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                  : "Conversion unavailable"}
              </span>
            </DarkPanel>
            <p className="text-xs leading-relaxed text-ink-muted">
              By submitting you confirm this card was obtained legitimately. Fraudulent submissions lead to account suspension and may be reported.
            </p>
          </div>
        )}

        {/* Navigation */}
        <div className="mt-8 flex items-center justify-between border-t border-line pt-5">
          <button onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0 || submitting} className="btn btn-ghost">
            <ArrowLeft className="size-4" /> Back
          </button>
          {step < STEPS.length - 1 ? (
            <button onClick={() => canContinue && setStep((s) => s + 1)} disabled={!canContinue} className="btn btn-primary">
              Continue <ArrowRight className="size-4" />
            </button>
          ) : (
            <button onClick={submit} disabled={submitting} className="btn btn-success px-8">
              {submitting ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
              Submit trade
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
