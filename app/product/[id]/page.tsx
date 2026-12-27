"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Bell } from "lucide-react";
import { useState } from "react";
import { usePrice } from "@/lib/store";
import { getProduct, catalogPath } from "@/lib/mock-data";
import { Stars, Price, Actions } from "@/components/product-card";
import { Button } from "@/components/ui/button";
export default function Detail() {
  const { id } = useParams<{ id: string }>();
  const p = getProduct(id);
  const [active, show] = useState(0);
  const { current, set } = usePrice(p?.id || "");
  if (!p)
    return (
      <div className="empty-state">
        <h1>Товар не найден</h1>
        <Link href="/catalog">Вернуться в каталог</Link>
      </div>
    );
  const terms = {
    Продавец: p.seller,
    Доставка: p.inStock ? p.deliveryDate : "Нет в наличии",
    Способ: p.deliveryType + (p.isFreeDelivery ? " · бесплатно" : ""),
    Возврат: p.returns + " после получения",
  };
  return (
    <div className="container page-shell">
      <Link className="back" href={catalogPath(p.category)}>
        <ArrowLeft size={17} />
        {p.category}
      </Link>
      <div className="detail-grid">
        <div className="gallery">
          <div className="main-img">
            <img src={p.images[active] || p.images[0]} alt={p.title} />
          </div>
          <div className="thumbs">
            {p.images.map((image, i) => (
              <button
                key={image}
                aria-label={`Фото ${i + 1}`}
                aria-pressed={active === i}
                onClick={() => show(i)}
              >
                <img src={image} alt="" />
              </button>
            ))}
          </div>
        </div>
        <div className="detail-content">
          <span className="source-label">{p.marketplace}</span>
          <h1>{p.title}</h1>
          <Stars p={p} />
          <p>{p.description}</p>
          <Price p={p} />
          <dl>
            {Object.entries(terms).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <Button asChild variant="dark" className="w-full">
            <a target="_blank" rel="noopener noreferrer" href={p.productUrl}>
              Перейти на {p.marketplace}
              <ArrowUpRight size={18} />
            </a>
          </Button>
          <p className="muted">
            Демо: откроется поиск модели на площадке. Уточните цену и условия
            там перед покупкой.
          </p>
          <Actions full id={p.id} />
          {current === undefined ? (
            <Button
              variant="outline"
              className="w-full"
              onClick={() => set(String(Math.round(p.price * 0.9)))}
            >
              <Bell size={17} />
              Следить за ценой
            </Button>
          ) : (
            <Link className="button button-primary w-full" href="/settings">
              Настроить уведомление · {current} ₽
            </Link>
          )}
          <h2>Характеристики</h2>
          <dl>
            {Object.entries(p.characteristics).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <h2>Отзывы</h2>
          {p.reviews.length ? (
            <>
              <p className="muted">Примеры отзывов из демо-каталога</p>
              {p.reviews.map((t) => (
                <blockquote key={t}>{t}</blockquote>
              ))}
            </>
          ) : (
            <p>Пока нет отзывов</p>
          )}
        </div>
      </div>
    </div>
  );
}
