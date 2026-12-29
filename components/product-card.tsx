"use client";
import { useState } from "react";
import { SizeChoice } from "@/components/size-choice";
import { OfferImage } from "./offer-image";
import { CartAction } from "./cart";
import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  ChartNoAxesColumn,
  Heart,
  Star,
  Truck,
} from "lucide-react";
import { useList, flip, keepOffers } from "@/lib/store";
import { formatPrice, productPath, reviewCount, plural } from "@/lib/mock-data";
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
    <>
      <div className={p.price === null ? "price unquoted" : "price"}>
        <strong>{formatPrice(p.price)}</strong>
        {p.discount > 0 && p.oldPrice !== null && (
          <>
            <s>{formatPrice(p.oldPrice)}</s>
            <b>−{p.discount}%</b>
          </>
        )}
      </div>
      {p.isSnapshot && (
        <small className="price-terms">
          {p.price === null
            ? "Откройте предложение"
            : p.priceNote ||
              (p.online ? "Цена на момент поиска" : "Цена из каталога")}
        </small>
      )}
    </>
  );
}
export function Stars({ p }: { p: Product }) {
  if (!p.rating)
    return p.reviewsCount === 0 ? (
      <div className="stars">Нет отзывов</div>
    ) : null;
  const count =
    p.reviewsCount != null
      ? reviewCount(p.reviewsCount)
      : p.ratingsCount != null
        ? plural(p.ratingsCount, ["оценка", "оценки", "оценок"])
        : p.feedbackCount != null
          ? plural(p.feedbackCount, [
              "оценка или отзыв",
              "оценки или отзыва",
              "оценок или отзывов",
            ])
          : "";
  return (
    <div className="stars">
      <Star size={15} fill="currentColor" />
      <b>{p.rating.toFixed(1).replace(".", ",")}</b>
      {count && ` · ${count}`}
    </div>
  );
}
export function ProductCard({
  product: p,
  priority = false,
  photoPending = false,
}: {
  product: Product;
  priority?: boolean;
  photoPending?: boolean;
}) {
  const path = productPath(p);
  const saveCard = () => {
    if (p.online) keepOffers([p]);
  };
  const [frame, setFrame] = useState(0);
  const label =
    p.marketplace === "AliExpress Россия" ? "AliExpress" : p.marketplace;
  const status =
    p.inStock === false
      ? "Нет в наличии"
      : p.deliveryDate
        ? "Доставка " + p.deliveryDate
        : "";
  return (
    <article
      className="product-card"
      data-offer={p.id}
      onClickCapture={saveCard}
      onAuxClickCapture={saveCard}
      onContextMenu={saveCard}
    >
      <div className="product-image-wrap" onMouseLeave={() => setFrame(0)}>
        <Link
          href={path}
          tabIndex={-1}
          aria-label={p.title}
          onMouseMove={(e) => {
            if (p.images.length > 1) {
              const box = e.currentTarget.getBoundingClientRect();
              setFrame(
                Math.max(
                  0,
                  Math.min(
                    p.images.length - 1,
                    Math.floor(
                      ((e.clientX - box.left) / box.width) * p.images.length,
                    ),
                  ),
                ),
              );
            }
          }}
        >
          <OfferImage
            p={p}
            frame={frame}
            priority={priority}
            alt={p.title}
            className={
              p.isSnapshot
                ? "market-image"
                : /^\/p\/\d/.test(p.images[0])
                  ? "cutout"
                  : "scene"
            }
          >
            {photoPending ? (
              <span
                className="market-image photo-loading"
                aria-label="Загружаем фото"
                role="img"
              />
            ) : (
              <span className="missing-photo market-image">
                Фото на площадке <ArrowUpRight size={16} />
              </span>
            )}
          </OfferImage>
        </Link>
        {p.images.length > 1 && (
          <div className="photo-bars" aria-hidden>
            {p.images.map((src, i) => (
              <i key={src} className={i === frame ? "current" : ""} />
            ))}
          </div>
        )}
        <Actions id={p.id} />
      </div>
      <div className="product-body">
        <div className="card-source">
          <span className="marketplace-badge">{p.marketplace}</span>
          {!p.isSnapshot && <b>Демо</b>}
          {p.online && <b>Из поиска</b>}
          {p.isNew && p.isSnapshot && <b>Новинка</b>}
        </div>
        <Price p={p} />
        <Link className="product-title" href={path} title={p.title}>
          {p.title}
        </Link>
        <p className="product-description">{p.description}</p>
        <Stars p={p} />
        <SizeChoice p={p} />
        <div className="product-meta">
          {status && (
            <div>
              <Truck size={15} />
              <strong>{status}</strong>
            </div>
          )}
          {p.deliveryType && <p>{p.deliveryType}</p>}
          <p className="seller-line" title={p.seller}>
            Продавец: {p.seller || "на площадке"}
          </p>
        </div>
        {p.isSnapshot && <CartAction p={p} />}
        {p.isSnapshot ? (
          <a
            href={p.productUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Перейти к товару на ${p.marketplace}`}
            className="button product-cta source-direct"
          >
            На {label}
            <ArrowUpRight size={16} />
          </a>
        ) : (
          <Button asChild variant="outline" className="product-cta">
            <Link href={path}>
              Перейти к товару <ArrowUpRight size={16} />
            </Link>
          </Button>
        )}
      </div>
    </article>
  );
}
export function Cards({
  list,
  pendingPhotos,
  rows = false,
}: {
  list: Product[];
  rows?: boolean;
  pendingPhotos?: Set<string>;
}) {
  return (
    <div className={`product-grid ${rows ? "list-view" : ""}`}>
      {list.map((p, i) => (
        <ProductCard
          key={p.id}
          product={p}
          priority={i < (rows ? 4 : 10)}
          photoPending={pendingPhotos?.has(p.id)}
        />
      ))}
    </div>
  );
}
