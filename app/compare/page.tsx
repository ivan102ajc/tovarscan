"use client";
import Link from "next/link";
import { useList, flip } from "@/lib/store";
import {
  products,
  formatPrice,
  productPath,
  pluralizeProducts,
} from "@/lib/mock-data";
import type { Product } from "@/lib/types";
export default function Compare() {
  const ids = useList("compare");
  const list = products.filter((p) => ids.includes(p.id));
  const keys = new Set(list.flatMap((p) => Object.keys(p.characteristics)));
  const rows: Record<string, (p: Product) => string | number> = {
    Цена: (p) => formatPrice(p.price),
    Скидка: (p) => p.discount + "%",
    Рейтинг: (p) => p.rating || "—",
    Отзывы: (p) => p.reviewsCount,
    Продавец: (p) => p.seller,
    Площадка: (p) => p.marketplace,
    Доставка: (p) =>
      p.inStock
        ? `${p.deliveryDate} · ${p.deliveryType}${p.isFreeDelivery ? " · бесплатно" : ""}`
        : "Нет в наличии",
    Возврат: (p) => p.returns,
  };
  for (const k of keys) rows[k] = (p) => p.characteristics[k] || "—";
  return (
    <div className="container page-shell">
      <div className="subpage-head">
        <h1>Сравнение</h1>
        <span>{pluralizeProducts(list.length)}</span>
      </div>
      {list.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Товары</th>
                {list.map((p) => (
                  <th key={p.id} className="compare-product">
                    <Link href={productPath(p)}>
                      <img src={p.images[0]} alt="" />
                      {p.title}
                    </Link>
                    <button onClick={() => flip("compare", p.id)}>
                      Убрать
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Object.entries(rows).map(([field, fn]) => (
                <tr key={field}>
                  <th>{field}</th>
                  {list.map((p) => (
                    <td key={p.id}>{fn(p)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-state">
          <h2>Добавьте товары для сравнения</h2>
          <p>
            Можно сравнивать предложения из разных категорий и с разных
            площадок.
          </p>
          <Link className="button button-dark" href="/catalog">
            Выбрать товары
          </Link>
        </div>
      )}
    </div>
  );
}
