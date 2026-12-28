"use client";

import { useState } from "react";
import { cn } from "@/components/ui";

/** Brand tile with a logo image and a color/initials fallback. */
export function BrandMark({
  name, color, textColor, imageUrl, size = "md", className, fallbackLabel = "initials",
}: {
  name: string; color: string; textColor: string; imageUrl?: string | null;
  size?: "xs" | "sm" | "md" | "lg"; className?: string;
  fallbackLabel?: "initials" | "name";
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const sizes = {
    xs: "size-6 rounded-md text-[7px]",
    sm: "size-9 rounded-lg text-[9px]",
    md: "size-12 rounded-xl text-[10px]",
    lg: "size-16 rounded-2xl text-xs",
  };
  const label = fallbackLabel === "name"
    ? name
    : name.length > 10
      ? name.split(" ").map((w) => w[0]).join("").slice(0, 3).toUpperCase()
      : name.toUpperCase();
  const showImage = Boolean(imageUrl) && failedUrl !== imageUrl;
  return (
    <div
      className={cn(
        "relative grid shrink-0 select-none place-items-center overflow-hidden !bg-cream-deep !text-ink font-extrabold tracking-tight shadow-sm",
        sizes[size],
        className,
      )}
      style={{ backgroundColor: color, color: textColor }}
      role="img"
      aria-label={name}
    >
      {!showImage && (
        <span className={cn("px-1 text-center leading-none", fallbackLabel === "name" && "text-[7px] leading-[0.85]")}>
          {label}
        </span>
      )}
      {showImage && imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-contain p-1.5"
          onError={() => setFailedUrl(imageUrl)}
        />
      )}
    </div>
  );
}

/** Country flag chip: flagcdn image with graceful ISO-code fallback. */
export function Flag({ iso2, size = "md" }: { iso2: string; size?: "sm" | "md" }) {
  const cls = size === "sm" ? "h-4 w-6" : "h-5 w-7";
  return (
    <span className={cn("relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[4px] bg-cream-deep ring-1 ring-line", cls)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`https://flagcdn.com/w80/${iso2.toLowerCase()}.png`}
        alt={iso2}
        loading="lazy"
        className="absolute inset-0 h-full w-full object-cover"
        onError={undefined}
      />
      <span className="relative text-[8px] font-bold text-ink-muted opacity-0">{iso2}</span>
    </span>
  );
}

export function CountryChip({ iso2, name }: { iso2: string; name: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Flag iso2={iso2} />
      <span className="text-sm font-medium text-ink">{name}</span>
    </span>
  );
}
