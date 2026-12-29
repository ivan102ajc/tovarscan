"use client";
import { RestoreGuest } from "@/components/restore-guest";
import { SizeChoice } from "@/components/size-choice";
import { CartAction } from "@/components/cart";
import { OfferImage } from "@/components/offer-image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Bell } from "lucide-react";
import { useState } from "react";
import { usePrice, useProducts } from "@/lib/store";
import { getProduct, catalogPath } from "@/lib/mock-data";
import { Stars, Price, Actions } from "@/components/product-card";
import { Button } from "@/components/ui/button";
export default function Detail() {
  const { id } = useParams<{ id: string }>();
  const all = useProducts();
  const p = getProduct(id) || all.find((row) => row.id === id);
  const [active, show] = useState(0);
  const { current, set } = usePrice(p?.id || "");
  if (!p && id.startsWith("online-")) return <RestoreGuest key={id} id={id} />;
  if (!p)
    return (
      <div className="empty-state">
        <h1>Товар не найден</h1>
        <Link href="/catalog">Вернуться в каталог</Link>
      </div>
    );
  const images = [...p.images, ...(p.gallery || [])];
  const price = p.price;
  const checked = new Date(p.updatedAt).toLocaleDateString("ru-RU", {
    timeZone: "Europe/Moscow",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const terms = {
    ...(p.sourceId ? { "Артикул на площадке": p.sourceId } : {}),
    Продавец: p.seller || "На площадке",
    Доставка:
      p.inStock === false
        ? "Нет в наличии"
        : p.deliveryDate || "Уточните на площадке",
    ...(p.deliveryType
      ? { Способ: p.deliveryType + (p.isFreeDelivery ? " · бесплатно" : "") }
      : {}),
    Возврат: p.returns
      ? p.returns + " после получения"
      : "По условиям площадки",
  };
  return (
    <div className="container page-shell">
      <Link className="back" href={catalogPath(p.category)}>
        <ArrowLeft size={17} />
        {p.category || "Каталог"}
      </Link>
      <div className="detail-grid">
        <div className="gallery">
          <div className="main-img">
            <OfferImage
              p={{ ...p, images }}
              large
              priority
              frame={active}
              alt={p.title}
            >
              <a
                className="missing-photo"
                target="_blank"
                rel="noopener noreferrer"
                href={p.productUrl}
              >
                Фото на площадке <ArrowUpRight size={17} />
              </a>
            </OfferImage>
          </div>
          <div className="thumbs">
            {images.map((image, i) => (
              <button
                key={image}
                aria-label={`Фото ${i + 1}`}
                aria-pressed={active === i}
                onClick={() => show(i)}
              >
                <img
                  loading={i < 4 ? "eager" : "lazy"}
                  src={
                    i < p.images.length
                      ? image
                      : image.replace("/images/big/", "/images/c516x688/")
                  }
                  alt=""
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (img.getAttribute("src") !== image) img.src = image;
                    else if (img.parentElement) img.parentElement.hidden = true;
                  }}
                />
              </button>
            ))}
          </div>
        </div>
        <div className="detail-content">
          <span className="source-label">
            {p.marketplace}
            {!p.isSnapshot && " · Демо"}
            {p.online && " · Из поиска"}
          </span>
          <h1>{p.title}</h1>
          <Stars p={p} />
          <p>{p.description}</p>
          <Price p={p} />
          <SizeChoice p={p} full />
          {p.isSnapshot && <CartAction p={p} />}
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
            {p.online
              ? `Данные выдачи за ${checked}. Проверьте стоимость и наличие на площадке.`
              : p.isSnapshot
                ? `Добавлено ${checked} ${p.indexed ? "из открытой выдачи" : "из каталога площадки"}. Цены и доставка могут отличаться в вашем регионе. Проверьте условия и наличие на сайте продавца.`
                : "Демо: откроется поиск модели на площадке. Цены и условия вымышлены."}
          </p>
          <Actions full id={p.id} />
          {price === null ? null : current === undefined ? (
            <Button
              variant="outline"
              className="w-full"
              onClick={() => set(String(Math.round(price * 0.9)))}
            >
              <Bell size={17} />
              Следить за ценой
            </Button>
          ) : (
            <Link className="button button-primary w-full" href="/settings">
              Настроить уведомление · {current} ₽
            </Link>
          )}
          {Object.keys(p.characteristics).length > 0 && <h2>Характеристики</h2>}
          <dl>
            {Object.entries({ ...p.characteristics, ...p.extraTraits }).map(
              ([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ),
            )}
          </dl>
          {p.sellerDescription && (
            <>
              <h2>Описание продавца</h2>
              <p className="seller-description">{p.sellerDescription}</p>
            </>
          )}
          <h2>Отзывы</h2>
          {p.isSnapshot ? (
            <a
              className="back underline"
              href={p.productUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Смотреть отзывы на {p.marketplace}
              <ArrowUpRight size={16} />
            </a>
          ) : p.reviews.length ? (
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
