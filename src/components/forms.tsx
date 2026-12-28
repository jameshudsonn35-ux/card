"use client";

import { useState, useTransition, type ReactNode, type FormEvent } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

type Result = { ok: boolean; error?: string } | void | undefined;

/** Wraps a server action with loading state + toast feedback. */
export function ActionForm({
  action, children, className, successMessage, onSuccess,
}: {
  action: (formData: FormData) => Promise<Result>;
  children: ReactNode;
  className?: string;
  successMessage?: string;
  onSuccess?: () => void;
}) {
  const [pending, start] = useTransition();
  return (
    <form
      className={className}
      onSubmit={(e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        start(async () => {
          const res = await action(fd);
          if (res && !res.ok) {
            toast.error(res.error ?? "Something went wrong.");
          } else if (res?.ok) {
            if (successMessage) toast.success(successMessage);
            onSuccess?.();
          }
        });
      }}
    >
      <fieldset disabled={pending} className="contents">
        {children}
      </fieldset>
    </form>
  );
}

export function SubmitButton({
  children, className = "btn btn-primary",
}: { children: ReactNode; className?: string }) {
  return (
    <button type="submit" className={className}>
      {children}
    </button>
  );
}

/** Button that runs a small server action with confirm dialog + toasts. */
export function ActionButton({
  action, children, className = "btn btn-outline", confirm, successMessage,
}: {
  action: () => Promise<Result>;
  children: ReactNode;
  className?: string;
  confirm?: string;
  successMessage?: string;
}) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className={className}
      onClick={() => {
        if (confirm && !window.confirm(confirm)) return;
        start(async () => {
          const res = await action();
          if (res && !res.ok) toast.error(res.error ?? "Something went wrong.");
          else if (res?.ok && successMessage) toast.success(successMessage);
        });
      }}
    >
      {pending && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
}

export function Field({
  label, children, hint, required,
}: { label: string; children: ReactNode; hint?: string; required?: boolean }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-baseline gap-1 text-[0.83rem] font-semibold text-ink">
        {label}
        {required && <span className="text-danger">*</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink-muted">{hint}</span>}
    </label>
  );
}

export function useCopyToClipboard(): (text: string) => void {
  return (text: string) => {
    navigator.clipboard?.writeText(text).then(() => toast.success("Copied to clipboard"));
  };
}

export { useState, useTransition };
