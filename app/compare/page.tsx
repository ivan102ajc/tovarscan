"use client";
import Link from "next/link";
import { useList, flip, useProducts } from "@/lib/store";
import { formatPrice, productPath, pluralizeProducts } from "@/lib/mock-data";
import type { Product } from "@/lib/types";
export default function Compare() {
  const allProducts = useProducts();
  const ids = useList("compare");
  const list = allProducts.filter((p) => ids.includes(p.id));
  const keys = new Set(list.flatMap((p) => Object.keys(p.characteristics)));
  const rows: Record<string, (p: Product) => string | number> = {
    Цена: (p) => formatPrice(p.price),
    "Условия цены": (p) =>
      p.priceNote || (p.isSnapshot ? "На площадке" : "Демо"),
    Скидка: (p) => (p.oldPrice ? p.discount + "%" : "—"),
    Рейтинг: (p) => p.rating || "—",
    Оценки: (p) => p.ratingsCount ?? "—",
    Отзывы: (p) => p.reviewsCount ?? "—",
    ...(list.some((p) => p.feedbackCount != null)
      ? { "Оценки или отзывы": (p: Product) => p.feedbackCount ?? "—" }
      : {}),
    Продавец: (p) => p.seller || "На площадке",
    Артикул: (p) => p.sourceId || "Демо",
    Площадка: (p) => p.marketplace,
    Доставка: (p) =>
      p.inStock === false
        ? "Нет в наличии"
        : p.deliveryDate
          ? [
              p.deliveryDate,
              p.deliveryType,
              p.isFreeDelivery ? "бесплатно" : "",
            ]
              .filter(Boolean)
              .join(" · ")
          : "На площадке",
    Возврат: (p) => p.returns || "На площадке",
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
                      {p.images[0] ? (
                        <img
                          src={p.images[0]}
                          referrerPolicy="no-referrer"
                          alt=""
                        />
                      ) : (
                        <span className="no-thumb">Без фото</span>
                      )}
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
