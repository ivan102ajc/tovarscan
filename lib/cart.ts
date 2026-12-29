import type { Marketplace } from "./types";

export const cartLimit = 150;
export const quantityLimit = 99;
export type Line = { id: string; size: string; quantity: number };
export type Quote = {
  count: number;
  missing: number;
  total: number | null;
  lines: (number | null)[];
  markets: Partial<Record<Marketplace, number | null>>;
};
export const lineKey = ({ id, size }: Pick<Line, "id" | "size">) => JSON.stringify([id, size]);

// Stored lines reference the app's validated offer registry, never a URL from cart storage.
export function parseCart(values: string[]) {
  const seen = new Set<string>();
  const result: Line[] = [];
  for (const raw of values.slice(0, cartLimit)) {
    try {
      const { id, size, quantity } = JSON.parse(raw);
      if (typeof id !== "string" || !id || id.length > 256 || typeof size !== "string" || size.length > 64 ||
          !Number.isInteger(quantity) || quantity < 1 || quantity > quantityLimit) continue;
      const key = lineKey({ id, size });
      if (seen.has(key)) continue;
      seen.add(key);
      result.push({ id, size, quantity });
    } catch { /* Ignore a corrupt line, not the whole cart. */ }
  }
  return result;
}
