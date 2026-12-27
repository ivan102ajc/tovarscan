"use client";
import Link from "next/link";
import { useList } from "@/lib/store";
import { allProducts, pluralizeProducts } from "@/lib/mock-data";
import { Cards } from "@/components/product-card";
export default function Favorites() {
  const ids = useList("favorites");
  const items = allProducts.filter((p) => ids.includes(p.id));
  return (
    <div className="container page-shell">
      <div className="subpage-head">
        <h1>Избранное</h1>
        <span>{pluralizeProducts(items.length)}</span>
      </div>
      {items.length ? (
        <Cards list={items} />
      ) : (
        <div className="empty-state">
          <h2>Пока ничего не сохранено</h2>
          <p>Нажмите на сердце в карточке, чтобы сохранить предложение.</p>
          <Link className="button button-dark" href="/catalog">
            Перейти в каталог
          </Link>
        </div>
      )}
    </div>
  );
}
