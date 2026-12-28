"use client";

import { toast } from "sonner";
import { Copy } from "lucide-react";

export function CopyButton({ text, label, small }: { text: string; label: string; small?: boolean }) {
  return (
    <button
      onClick={() => {
        navigator.clipboard?.writeText(text.startsWith("/") ? `${window.location.origin}${text}` : text);
        toast.success("Copied to clipboard");
      }}
      className={small
        ? "inline-flex items-center gap-1 rounded-lg bg-cream/10 px-2.5 py-1.5 text-xs font-semibold text-cream transition-colors hover:bg-cream/20"
        : "btn btn-accent px-5 py-3 text-sm"}
    >
      <Copy className={small ? "size-3" : "size-4"} /> {label}
    </button>
  );
}
