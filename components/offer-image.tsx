"use client";
import { useState, type ReactNode } from "react";
import { wbPhoto } from "@/lib/wb-photos";
import type { Product } from "@/lib/types";

// A smaller rendition of the exact same picture, not a second gallery frame.
export function OfferImage({
  p,
  frame = 0,
  large = false,
  priority = false,
  alt = "",
  className,
  children,
}: {
  p: Product;
  frame?: number;
  large?: boolean;
  priority?: boolean;
  alt?: string;
  className?: string;
  children: ReactNode;
}) {
  const [failed, mark] = useState<string[]>([]);
  const current = p.images[frame] || p.images[0];
  const wb =
    p.online && p.marketplace === "Wildberries" && p.sourceId
      ? wbPhoto(p.sourceId)
      : undefined;
  const tile = wb?.replace("/images/big/", "/images/c516x688/");
  const first = wb && current === wb && !large ? tile : current;
  const src = [first, current, ...p.images, wb, tile].find(
    (s) => s && !failed.includes(s),
  );
  if (!src) return <>{children}</>;
  return (
    <img
      key={src}
      src={src}
      referrerPolicy="no-referrer"
      alt={alt}
      className={className}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      onError={() => mark((old) => (old.includes(src) ? old : [...old, src]))}
    />
  );
}
