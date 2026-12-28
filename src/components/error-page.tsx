"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Home, Layers, RefreshCcw, ShieldAlert } from "lucide-react";
import { DarkPanel } from "@/components/ui";

export function ErrorPage({
  kind,
  reset,
}: {
  kind: "not-found" | "error";
  reset?: () => void;
}) {
  const router = useRouter();
  const isNotFound = kind === "not-found";
  const code = isNotFound ? "404" : "500";
  const title = isNotFound ? "This page wandered off" : "Something went wrong";
  const description = isNotFound
    ? "The page you are looking for may have moved, been removed, or never existed."
    : "We hit an unexpected problem. Your account and data are safe, so please try again.";

  return (
    <main className="relative flex min-h-[100svh] items-center justify-center overflow-hidden bg-cream px-4 py-10 sm:px-6">
      <div className="pointer-events-none absolute -left-32 -top-32 size-80 rounded-full bg-primary/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-32 size-96 rounded-full bg-cream-dark/70 blur-3xl" />

      <div className="relative w-full max-w-2xl">
        <Link href="/" className="mb-8 inline-flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-cream-dark text-ink shadow-sm">
            <Layers className="size-4.5" strokeWidth={2.4} />
          </span>
          <span className="font-display text-[1.35rem] font-semibold tracking-tight text-ink">CardNova</span>
        </Link>

        <DarkPanel className="rounded-[2rem] p-6 sm:p-10">
          <div className="flex items-start justify-between gap-4">
            <span className="grid size-11 place-items-center rounded-2xl border border-cream/10 bg-cream/10 text-cream-dark">
              {isNotFound ? <Home className="size-5" /> : <ShieldAlert className="size-5" />}
            </span>
            <span className="font-display text-5xl font-semibold tabular text-primary sm:text-6xl">{code}</span>
          </div>

          <div className="mt-8 max-w-lg">
            <p className="text-[0.68rem] font-bold uppercase tracking-[0.18em] text-cream/45">
              {isNotFound ? "Page not found" : "Unexpected error"}
            </p>
            <h1 className="mt-3 font-display text-3xl font-semibold leading-tight tracking-tight text-cream sm:text-4xl">
              {title}
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-cream/65 sm:text-base">
              {description}
            </p>
          </div>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            {isNotFound ? (
              <>
                <Link href="/" className="btn btn-primary">
                  <Home className="size-4" /> Back to home
                </Link>
                <button type="button" onClick={() => router.back()} className="btn border border-cream/15 bg-cream/10 text-cream hover:bg-cream/15">
                  <ArrowLeft className="size-4" /> Go back
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={reset} className="btn btn-primary">
                  <RefreshCcw className="size-4" /> Try again
                </button>
                <Link href="/" className="btn border border-cream/15 bg-cream/10 text-cream hover:bg-cream/15">
                  <Home className="size-4" /> Back to home
                </Link>
              </>
            )}
          </div>

          <div className="mt-8 border-t border-cream/10 pt-5 text-xs text-cream/45">
            Need help? <Link href="/support" className="font-semibold text-cream/70 underline-offset-4 hover:text-cream hover:underline">Contact CardNova support</Link>
          </div>
        </DarkPanel>
      </div>
    </main>
  );
}
