'use client';

import Link from "next/link";
import { ArrowUpRight, Check, GitCompareArrows, Heart, Star } from "lucide-react";
import { useEffect, useState } from "react";
import type { Product } from "@/lib/types";
import { formatPrice, marketplaceMeta } from "@/lib/mock-data";

function readIds(key: string) {
  try { return JSON.parse(localStorage.getItem(key) || "[]") as string[]; } catch { return []; }
}

function announceStorage() {
  window.dispatchEvent(new Event("tovarscan:storage"));
}

export function ProductCard({ product, compact = false }: { product: Product; compact?: boolean }) {
  const [favorite, setFavorite] = useState(false);
  const [compare, setCompare] = useState(false);
  const meta = marketplaceMeta[product.marketplace];

  useEffect(() => {
    setFavorite(readIds("tovarscan:favorites").includes(product.id));
    setCompare(readIds("tovarscan:compare").includes(product.id));
  }, [product.id]);

  const toggleFavorite = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    const ids = readIds("tovarscan:favorites");
    const next = ids.includes(product.id) ? ids.filter((id) => id !== product.id) : [...ids, product.id];
    localStorage.setItem("tovarscan:favorites", JSON.stringify(next));
    setFavorite(next.includes(product.id));
    announceStorage();
  };

  const toggleCompare = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    const ids = readIds("tovarscan:compare");
    const next = ids.includes(product.id) ? ids.filter((id) => id !== product.id) : [...ids, product.id];
    localStorage.setItem("tovarscan:compare", JSON.stringify(next));
    setCompare(next.includes(product.id));
    announceStorage();
  };

  return (
    <article className={`product-card ${compact ? "compact" : ""}`}>
      <Link href={`/product/${product.id}`} className="product-image-wrap" aria-label={`Открыть ${product.title}`}>
        <img className="product-image" src={product.images[0]} alt={product.title} loading="lazy" />
        <span className="marketplace-badge"><span className={`marketplace-dot ${meta.tone}`} />{product.marketplace}</span>
        <button className={`favorite-button ${favorite ? "active" : ""}`} onClick={toggleFavorite} aria-label={favorite ? "Убрать из избранного" : "Добавить в избранное"}><Heart size={16} fill={favorite ? "currentColor" : "none"} /></button>
      </Link>
      <div className="product-body">
        <Link href={`/product/${product.id}`}><h3 className="product-title">{product.title}</h3></Link>
        <div className="product-rating"><Star className="rating-star" size={13} fill="currentColor" /><strong>{product.rating}</strong><span>·</span><span>{product.reviewsCount.toLocaleString("ru-RU")} отзывов</span></div>
        <div className="product-price-row"><span className="product-price">{formatPrice(product.price)}</span><span className="product-old-price">{formatPrice(product.oldPrice)}</span><span className="discount-pill">−{product.discount}%</span></div>
        <div className="product-meta"><span><strong>Доставка {product.deliveryDate}</strong> · {product.deliveryType}</span><span>Продавец: <strong>{product.seller}</strong></span></div>
        <div className="product-actions">
          <Link className="product-cta" href={`/product/${product.id}`}><span>Перейти к товару</span><ArrowUpRight size={14} style={{ display: "inline", verticalAlign: "-3px", marginLeft: 4 }} /></Link>
          <div className="product-secondary-actions"><button className={`product-action ${favorite ? "active" : ""}`} onClick={toggleFavorite} aria-label="В избранное"><Heart size={15} fill={favorite ? "currentColor" : "none"} /></button><button className={`product-action ${compare ? "active" : ""}`} onClick={toggleCompare} aria-label="Сравнить">{compare ? <Check size={15} /> : <GitCompareArrows size={15} />}</button></div>
        </div>
      </div>
    </article>
  );
}
