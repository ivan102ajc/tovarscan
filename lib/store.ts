"use client";
import { useSyncExternalStore, useMemo } from "react";
import { allProducts } from "./mock-data";
import { decodeOnline } from "./stored-offer";
import { lineKey, parseCart, cartLimit, quantityLimit, type Line } from "./cart";
import type { Product } from "./types";
const event = "tovarscan:storage";
function subscribe(notify: () => void) {
  window.addEventListener(event, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(event, notify);
    window.removeEventListener("storage", notify);
  };
}
const fallback = new Map<string, string>();
function read(key: string) {
  try {
    return (
      fallback.get(key) ?? localStorage.getItem("tovarscan:" + key) ?? "[]"
    );
  } catch {
    return fallback.get(key) ?? "[]";
  }
}
function parse(raw: string): string[] {
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}
export function save(key: string, items: string[]) {
  const raw = JSON.stringify(items);
  try {
    localStorage.setItem("tovarscan:" + key, raw);
    fallback.delete(key);
  } catch {
    fallback.set(key, raw);
  }
  window.dispatchEvent(new Event(event));
}
export function useList(key: string) {
  return parse(
    useSyncExternalStore(
      subscribe,
      () => read(key),
      () => "[]",
    ),
  );
}
export function useCartLines() {
  const raw = useSyncExternalStore(subscribe, () => read("cart"), () => "[]");
  return useMemo(() => parseCart(parse(raw)), [raw]);
}
export function editCart(item: Pick<Line, "id" | "size">, operation: "add" | "plus" | "minus" | "remove") {
  const rows = parseCart(parse(read("cart")));
  const index = rows.findIndex((r) => lineKey(r) === lineKey(item));
  if (index < 0) {
    if (operation !== "add" || rows.length >= cartLimit) return;
    rows.unshift({ id: item.id, size: item.size, quantity: 1 });
  } else if (operation === "remove") rows.splice(index, 1);
  else if (operation === "plus" && rows[index].quantity < quantityLimit) rows[index].quantity++;
  else if (operation === "minus" && rows[index].quantity > 1) rows[index].quantity--;
  else return;
  save("cart", rows.map((r) => JSON.stringify(r)));
}
export function flip(key: string, id: string) {
  const items = parse(read(key));
  save(
    key,
    items.includes(id) ? items.filter((x) => x !== id) : [id, ...items],
  );
}
export function remember(q: string) {
  if (q)
    save(
      "history",
      [q, ...parse(read("history")).filter((s) => s !== q)].slice(0, 20),
    );
}
export function usePrice(id: string) {
  const rules = useList("alerts");
  const other = rules.filter((x) => !x.startsWith(id + ":"));
  const current = rules.find((x) => x.startsWith(id + ":"))?.split(":")[1];
  return {
    current,
    set: (value?: string) =>
      save(
        "alerts",
        value === undefined ? other : [...other, id + ":" + value],
      ),
  };
}
function unpack(raw: string) {
  return parse(raw)
    .map(decodeOnline)
    .filter((p): p is Product => p !== null);
}
// Only restore media for the very same seller and URL, including SKU options.
export function withSavedImages(items: Product[]) {
  const saved = new Map(unpack(read("online")).map((p) => [p.id, p]));
  return items.map((p) => {
    const old = saved.get(p.id);
    return !p.images.length &&
      old?.images.length &&
      old.productUrl === p.productUrl &&
      old.marketplace === p.marketplace &&
      old.seller === p.seller
      ? { ...p, images: old.images }
      : p;
  });
}
// Keep pinned offers, plus recently opened cards. Never evict a pinned record to add a recent view.
export function keepOffers(items: Product[]) {
  if (!items.length) return;
  const old = unpack(read("online"));
  const pinned = new Set([
    ...parseCart(parse(read("cart"))).map((r) => r.id),
    ...parse(read("favorites")),
    ...parse(read("compare")),
    ...parse(read("alerts")).map((x) => x.split(":")[0]),
  ]);
  const merged = new Map<string, Product>();
  for (const p of [...items, ...old])
    if (p.online && !merged.has(p.id)) merged.set(p.id, p);
  let recent = 0;
  const kept = [...merged.values()].filter(
    (p) => pinned.has(p.id) || recent++ < 40,
  );
  const records = kept.map((p) => JSON.stringify(p));
  if (JSON.stringify(records) !== read("online")) save("online", records);
}
export function useProducts() {
  const raw = useSyncExternalStore(
    subscribe,
    () => read("online"),
    () => "[]",
  );
  return useMemo(() => [...allProducts, ...unpack(raw)], [raw]);
}
export function refreshPinned(items: Product[]) {
  const pinned = new Set([
    ...parseCart(parse(read("cart"))).map((r) => r.id),
    ...parse(read("favorites")),
    ...parse(read("compare")),
    ...parse(read("alerts")).map((x) => x.split(":")[0]),
  ]);
  keepOffers(items.filter((p) => pinned.has(p.id)));
}
