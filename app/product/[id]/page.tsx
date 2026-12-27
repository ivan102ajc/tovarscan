'use client';

import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Check, GitCompareArrows, Heart, ShieldCheck, Star, Truck } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { formatPrice, getProduct, marketplaceMeta } from "@/lib/mock-data";

export default function ProductPage() {
  const params = useParams<{ id: string }>();
  const product = getProduct(params.id);
  const [activeImage, setActiveImage] = useState(0);
  const [favorite, setFavorite] = useState(false);
  const [compare, setCompare] = useState(false);

  useEffect(() => {
    if (!product) return;
    const favorites = JSON.parse(localStorage.getItem("tovarscan:favorites") || "[]") as string[];
    const comparisons = JSON.parse(localStorage.getItem("tovarscan:compare") || "[]") as string[];
    setFavorite(favorites.includes(product.id));
    setCompare(comparisons.includes(product.id));
  }, [product]);

  if (!product) return <div className="page-shell"><div className="container"><div className="empty-state"><div><h2>Товар не найден</h2><p>Похоже, ссылка устарела. Вернитесь в каталог и выберите другое предложение.</p><Link className="button button-dark" href="/catalog?q=часы">В каталог</Link></div></div></div></div>;

  const meta = marketplaceMeta[product.marketplace];
  const toggle = (key: "favorites" | "compare", value: boolean, setter: (value: boolean) => void) => {
    const ids = JSON.parse(localStorage.getItem(`tovarscan:${key}`) || "[]") as string[];
    const next = value ? ids.filter((id) => id !== product.id) : [...ids, product.id];
    localStorage.setItem(`tovarscan:${key}`, JSON.stringify(next));
    setter(!value);
    window.dispatchEvent(new Event("tovarscan:storage"));
  };

  return (
    <div className="page-shell"><div className="container">
      <Link href={`/catalog?q=${encodeURIComponent(product.category)}`} className="muted" style={{ display: "inline-flex", alignItems: "center", gap: 7, marginBottom: 22, fontSize: 12, fontWeight: 800 }}><ArrowLeft size={15} /> Вернуться к результатам</Link>
      <div className="detail-grid">
        <div className="detail-gallery"><div className="gallery-thumbs">{product.images.map((image, index) => <button className={`gallery-thumb ${activeImage === index ? "active" : ""}`} onClick={() => setActiveImage(index)} key={image}><img src={image} alt="" /></button>)}</div><div className="gallery-main"><img src={product.images[activeImage]} alt={product.title} /></div></div>
        <div className="detail-content"><div className="eyebrow"><span className={`marketplace-dot ${meta.tone}`} style={{ display: "inline-block", marginRight: 7 }} /> Источник: {product.marketplace}</div><h1>{product.title}</h1><p className="detail-description">{product.description}</p><div className="product-rating" style={{ marginTop: 16, fontSize: 12 }}><Star className="rating-star" size={15} fill="currentColor" /><strong>{product.rating}</strong><span>·</span><span>{product.reviewsCount.toLocaleString("ru-RU")} отзывов</span></div><div className="detail-price-box"><span className="detail-price">{formatPrice(product.price)}</span><span className="detail-old-price">{formatPrice(product.oldPrice)}</span><span className="detail-discount">−{product.discount}%</span></div><div className="detail-info"><div className="info-cell"><span>Продавец</span><strong>{product.seller}</strong></div><div className="info-cell"><span>Доставка</span><strong>{product.deliveryDate}</strong></div><div className="info-cell"><span>Способ</span><strong>{product.deliveryType}</strong></div><div className="info-cell"><span>Возврат</span><strong>14 дней</strong></div></div><div className="detail-actions"><button className="button button-dark" onClick={() => window.open(product.productUrl, "_blank", "noopener,noreferrer")}>Перейти на {product.marketplace} <ArrowUpRight size={16} /></button><button className={`button ${favorite ? "button-primary" : "button-outline"}`} onClick={() => toggle("favorites", favorite, setFavorite)}><Heart size={16} fill={favorite ? "currentColor" : "none"} />{favorite ? "В избранном" : "В избранное"}</button><button className={`button ${compare ? "button-primary" : "button-outline"}`} onClick={() => toggle("compare", compare, setCompare)}>{compare ? <Check size={16} /> : <GitCompareArrows size={16} />}{compare ? "В сравнении" : "Сравнить"}</button></div><div className="detail-info" style={{ marginBottom: 22 }}><div className="info-cell"><Truck size={16} style={{ marginBottom: 8 }} /><span>Доставка</span><strong>Проверяется на сайте продавца</strong></div><div className="info-cell"><ShieldCheck size={16} style={{ marginBottom: 8 }} /><span>Покупка</span><strong>Завершается на исходной площадке</strong></div></div><div className="specs"><h2>Характеристики предложения</h2>{Object.entries(product.characteristics).map(([key, value]) => <div className="spec-row" key={key}><span>{key}</span><strong>{value}</strong></div>)}</div></div>
      </div>
    </div></div>
  );
}
