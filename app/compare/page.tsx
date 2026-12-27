'use client';

import Link from "next/link";
import { ArrowUpRight, GitCompareArrows, X } from "lucide-react";
import { useEffect, useState } from "react";
import { formatPrice, products } from "@/lib/mock-data";

export default function ComparePage() {
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => { setIds(JSON.parse(localStorage.getItem("tovarscan:compare") || "[]")); }, []);
  const selected = products.filter((product) => ids.includes(product.id));
  const remove = (id: string) => { const next = ids.filter((item) => item !== id); localStorage.setItem("tovarscan:compare", JSON.stringify(next)); setIds(next); window.dispatchEvent(new Event("tovarscan:storage")); };
  const rows = [
    ["Цена", (id: string) => formatPrice(products.find((item) => item.id === id)?.price || 0)],
    ["Скидка", (id: string) => `−${products.find((item) => item.id === id)?.discount || 0}%`],
    ["Рейтинг", (id: string) => `${products.find((item) => item.id === id)?.rating || "—"}`],
    ["Отзывы", (id: string) => `${(products.find((item) => item.id === id)?.reviewsCount || 0).toLocaleString("ru-RU")}`],
    ["Продавец", (id: string) => products.find((item) => item.id === id)?.seller || "—"],
    ["Площадка", (id: string) => products.find((item) => item.id === id)?.marketplace || "—"],
    ["Доставка", (id: string) => products.find((item) => item.id === id)?.deliveryDate || "—"],
    ["Возврат", () => "14 дней"],
  ] as const;
  return <div className="page-shell"><div className="container"><div className="subpage-head"><div><div className="eyebrow">Рядом виднее</div><h1>Сравнение</h1></div><span className="muted" style={{ fontSize: 12 }}>{selected.length} предложения</span></div>{selected.length ? <div className="compare-table-wrap"><table className="compare-table"><thead><tr><th>Параметр</th>{selected.map((product) => <td key={product.id}><div className="compare-product"><img src={product.images[0]} alt="" /><div><strong>{product.title}</strong><button className="button button-ghost button-sm" onClick={() => remove(product.id)}><X size={12} /> Убрать</button></div></div></td>)}</tr></thead><tbody>{rows.map(([label, getter]) => <tr key={label}><th>{label}</th>{selected.map((product) => <td key={product.id}>{getter(product.id)}</td>)}</tr>)}<tr><th>Действие</th>{selected.map((product) => <td key={product.id}><Link className="button button-dark button-sm" href={`/product/${product.id}`}>Открыть <ArrowUpRight size={13} /></Link></td>)}</tr></tbody></table></div> : <div className="empty-state" style={{ marginTop: 28 }}><div><GitCompareArrows size={30} /><h2>Добавьте товары для сравнения</h2><p>Сравнивайте отдельные предложения даже с разных площадок — цену, рейтинг, продавца и доставку.</p><Link className="button button-dark" href="/catalog?q=часы">Найти товары</Link></div></div>}</div></div>;
}
