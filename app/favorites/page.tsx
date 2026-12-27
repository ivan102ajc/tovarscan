'use client';

import Link from "next/link";
import { Heart, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { ProductCard } from "@/components/product-card";
import { products, pluralizeProducts } from "@/lib/mock-data";

export default function FavoritesPage() {
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => { setIds(JSON.parse(localStorage.getItem("tovarscan:favorites") || "[]")); }, []);
  const saved = products.filter((product) => ids.includes(product.id));
  return <div className="page-shell"><div className="container"><div className="subpage-head"><div><div className="eyebrow">Ваша полка</div><h1>Избранное</h1></div><span className="muted" style={{ fontSize: 12 }}>{pluralizeProducts(saved.length)}</span></div>{saved.length ? <div className="product-grid" style={{ marginTop: 28 }}>{saved.map((product) => <ProductCard key={product.id} product={product} />)}</div> : <div className="empty-state" style={{ marginTop: 28 }}><div><Heart size={28} /><h2>Пока ничего не сохранено</h2><p>Добавляйте понравившиеся отдельные предложения, чтобы вернуться к ним позже.</p><Link className="button button-dark" href="/catalog?q=часы"><Search size={15} /> Перейти к поиску</Link></div></div>}</div></div>;
}
