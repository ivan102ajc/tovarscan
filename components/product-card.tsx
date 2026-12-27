"use client";
import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  ChartNoAxesColumn,
  Heart,
  Star,
  Truck,
} from "lucide-react";
import { useList, flip } from "@/lib/store";
import { formatPrice, productPath, reviewCount } from "@/lib/mock-data";
import type { Product } from "@/lib/types";
import { Button } from "@/components/ui/button";
export function Actions({ id, full = false }: { id: string; full?: boolean }) {
  const fav = useList("favorites").includes(id),
    comp = useList("compare").includes(id);
  return (
    <div className={full ? "full-actions" : "over-actions"}>
      <button
        className="favorite-button"
        onClick={() => flip("favorites", id)}
        aria-label={fav ? "Убрать из избранного" : "В избранное"}
        aria-pressed={fav}
        title={fav ? "Убрать из избранного" : "В избранное"}
      >
        <Heart size={20} fill={fav ? "currentColor" : "none"} />
        {full && (fav ? "В избранном" : "В избранное")}
      </button>
      <button
        className="compare-button"
        onClick={() => flip("compare", id)}
        aria-label={comp ? "Убрать из сравнения" : "Сравнить"}
        aria-pressed={comp}
        title={comp ? "Убрать из сравнения" : "Сравнить"}
      >
        {comp ? (
          <Check size={20} />
        ) : (
          <ChartNoAxesColumn size={20} strokeWidth={2.6} />
        )}
        {full && (comp ? "В сравнении" : "Сравнить")}
      </button>
    </div>
  );
}
export function Price({ p }: { p: Product }) {
  return (
    <div className="price">
      <strong>{formatPrice(p.price)}</strong>
      {p.discount > 0 && (
        <>
          <s>{formatPrice(p.oldPrice)}</s>
          <b>−{p.discount}%</b>
        </>
      )}
    </div>
  );
}
export function Stars({ p }: { p: Product }) {
  return (
    <div className="stars">
      <Star size={15} fill="currentColor" />
      {p.reviewsCount > 0 ? (
        <>
          <b>{p.rating.toFixed(1).replace(".", ",")}</b> ·{" "}
          {reviewCount(p.reviewsCount)}
        </>
      ) : (
        "Нет отзывов"
      )}
    </div>
  );
}
export function ProductCard({ product: p }: { product: Product }) {
  const path = productPath(p);
  return (
    <article className="product-card" data-offer={p.id}>
      <div className="product-image-wrap">
        <Link href={path} tabIndex={-1} aria-label={p.title}>
          <img
            loading="lazy"
            src={p.images[0]}
            alt={p.title}
            className={/^\/p\/\d/.test(p.images[0]) ? "cutout" : "scene"}
          />
        </Link>
        <span className="marketplace-badge">{p.marketplace}</span>
        <Actions id={p.id} />
      </div>
      <div className="product-body">
        <Price p={p} />
        <Link className="product-title" href={path}>
          {p.title}
        </Link>
        <p className="product-description">{p.description}</p>
        <Stars p={p} />
        <div className="product-meta">
          <div>
            <Truck size={15} />
            <strong>
              {p.inStock ? "Доставка " + p.deliveryDate : "Нет в наличии"}
            </strong>
          </div>
          <p>{p.deliveryType}</p>
          <p>Продавец: {p.seller}</p>
        </div>
        <Button asChild variant="outline" className="product-cta">
          <Link href={path}>
            Перейти к товару <ArrowUpRight size={16} />
          </Link>
        </Button>
      </div>
    </article>
  );
}
export function Cards({
  list,
  rows = false,
}: {
  list: Product[];
  rows?: boolean;
}) {
  return (
    <div className={`product-grid ${rows ? "list-view" : ""}`}>
      {list.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}
