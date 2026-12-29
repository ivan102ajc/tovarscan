"use client";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { Check, Minus, Plus, ShoppingBag } from "lucide-react";
import { cartLimit, quantityLimit, type Line, type Quote } from "@/lib/cart";
import { useCartLines, editCart, keepOffers, useList } from "@/lib/store";
import { formatPrice, pluralizeProducts } from "@/lib/mock-data";
import type { Product } from "@/lib/types";

type Item = Line & { product?: Product };
type CartState = {
  items: Item[];
  quote?: Quote;
  failed: boolean;
  retry: () => void;
  ready: boolean;
};
const Cart = createContext<CartState>({ items: [], failed: false, ready: false, retry: () => {} });
export const useCart = () => useContext(Cart);

export function CartProvider({ products, children }: { products: Product[]; children: ReactNode }) {
  const lines = useCartLines();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const items = useMemo(() => {
    if (!lines.length) return [];
    const registry = new Map(products.filter((p) => p.isSnapshot).map((p) => [p.id, p]));
    return lines.map((row) => ({ ...row, product: registry.get(row.id) }));
  }, [products, lines]);
  // Only unit prices, counts and marketplace names are needed for an estimate.
  const body = JSON.stringify(items.flatMap(({ product: p, quantity }) => p ? [{
    marketplace: p.marketplace, quantity, price: p.inStock === false ? null : p.price,
  }] : []));
  const [reply, setReply] = useState<{ body: string; quote?: Quote }>();
  const [revision, retry] = useState(0);
  useEffect(() => {
    if (body === "[]") { setReply(undefined); return; }
    const controller = new AbortController();
    let current = true;
    const timer = setTimeout(() => controller.abort(), 10000);
    async function estimate() {
      try {
        const response = await fetch("/api/cart", {
          method: "POST", body, headers: { "Content-Type": "application/json" },
          credentials: "omit", cache: "no-store", signal: controller.signal,
          referrerPolicy: "no-referrer",
        });
        if (!response.ok) throw Error();
        const quote: Quote = await response.json();
        if (current) setReply({ body, quote });
      } catch {
        if (current) setReply({ body });
      } finally { clearTimeout(timer); }
    }
    void estimate();
    return () => { current = false; controller.abort(); clearTimeout(timer); };
  }, [body, revision]);
  const response = reply?.body === body ? reply : undefined;
  return (
    <Cart.Provider value={{
      items, ready, quote: response?.quote, failed: !!response && !response.quote,
      retry: () => { setReply(undefined); retry((v) => v + 1); },
    }}>
      {children}
    </Cart.Provider>
  );
}

export function CartLink({ current }: { current: boolean }) {
  const { quote, items } = useCart();
  const amount = quote?.total != null ? formatPrice(quote.total) : "";
  const label = quote ? `Корзина, ${pluralizeProducts(quote.count)}${amount ? `, ${amount}` : ""}` : "Корзина";
  return (
    <Link className="bag-link" href="/cart" aria-label={label} title={label} aria-current={current ? "page" : undefined}>
      <ShoppingBag size={21} strokeWidth={2} />
      <span>{amount || "Корзина"}</span>
      {items.length > 0 && <b aria-live="polite">{quote?.count || "•"}</b>}
    </Link>
  );
}

export function Stepper({ item }: { item: Line }) {
  return (
    <div className="bag-step" role="group" aria-label="Количество">
      <button type="button" aria-label="Уменьшить количество" disabled={item.quantity <= 1} onClick={() => editCart(item, "minus")}><Minus size={17} /></button>
      <output>{item.quantity}</output>
      <button type="button" aria-label="Увеличить количество" disabled={item.quantity >= quantityLimit} onClick={() => editCart(item, "plus")}><Plus size={17} /></button>
    </div>
  );
}

export function CartAction({ p }: { p: Product }) {
  const { items, ready } = useCart();
  const [selected] = useList(`size:${p.id}`);
  const size = p.sizes?.find((s) => s.label === selected)?.label ?? "";
  const item = { id: p.id, size };
  const existing = items.find((r) => r.id === p.id && r.size === size);
  if (existing) return (
    <Link href="/cart" className="add-bag is-added"><Check size={18} />В корзине · {existing.quantity}</Link>
  );
  if (p.inStock === false) return null;
  if (items.length >= cartLimit) return <Link className="add-bag" href="/cart">Корзина заполнена</Link>;
  const needsSize = !!p.sizes?.length && !size;
  return (
    <button className="add-bag" type="button" disabled={!ready || needsSize}
      onClick={() => {
        if (p.online) keepOffers([p]);
        editCart(item, "add");
      }}>
      <ShoppingBag size={18} />{needsSize ? "Выберите размер" : "В корзину"}
    </button>
  );
}
