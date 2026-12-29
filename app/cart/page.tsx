"use client";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, ArrowRight, Trash2, ShoppingBag } from "lucide-react";
import { useCart, Stepper } from "@/components/cart";
import { Giraffe } from "@/components/giraffe";
import { OfferImage } from "@/components/offer-image";
import { editCart } from "@/lib/store";
import { formatPrice, productPath, pluralizeProducts } from "@/lib/mock-data";
import { lineKey } from "@/lib/cart";

export default function Basket() {
  const { items, quote, failed, ready, retry } = useCart();
  const rows = items.filter((r) => r.product);
  const lost = items.filter((r) => !r.product);
  if (!ready) return <div className="container page-shell" role="status">Открываем корзину…</div>;
  if (!items.length) return (
    <div className="container page-shell">
      <section className="bag-empty">
        <div>
          <span className="eyebrow">ТоварСкан · Корзина</span>
          <h1>Корзина пока пуста</h1>
          <p>Добавьте товары из разных магазинов. Жора покажет, сколько всё вместе стоит.</p>
          <Link className="button button-dark" href="/catalog">В каталог <ArrowRight size={18} /></Link>
        </div>
        <Giraffe />
      </section>
    </div>
  );
  return (
    <div className="container page-shell bag-page">
      <Link href="/catalog" className="back"><ArrowLeft size={17} /> Продолжить выбор</Link>
      <h1>Корзина {quote && <small>{pluralizeProducts(quote.count)}</small>}</h1>
      <div className="bag-layout">
        <section aria-label="Товары в корзине" className="bag-lines">
          {rows.map((r, i) => {
            const p = r.product!;
            const variant = r.size || p.characteristics.Размер;
            return (
              <article key={lineKey(r)} className="bag-row" data-cart-item={p.id}>
                <Link className="bag-thumb" href={productPath(p)} aria-label={p.title}>
                  <OfferImage p={p} alt=""><ShoppingBag size={30} /></OfferImage>
                </Link>
                <div className="bag-info">
                  <div className="bag-caption">{p.marketplace}{p.seller && ` · ${p.seller}`}</div>
                  <Link href={productPath(p)} className="bag-name">{p.title}</Link>
                  {variant && <div>Размер: <b>{variant}</b></div>}
                  <div className="muted">{p.inStock === false ? "Нет в наличии" : p.price === null ? "Цена не указана" : `${formatPrice(p.price)} за шт.`}</div>
                  {p.priceNote && <div className="muted">{p.priceNote}</div>}
                  <a className="bag-seller" href={p.productUrl} target="_blank" rel="noopener noreferrer">На {p.marketplace} <ArrowUpRight size={16} /></a>
                </div>
                <div className="bag-tools">
                  <strong>{quote ? formatPrice(quote.lines[i]) : "—"}</strong>
                  <Stepper item={r} />
                  <button type="button" className="bag-remove" aria-label={`Удалить ${p.title}`} onClick={() => editCart(r, "remove")}><Trash2 size={17} /> Удалить</button>
                </div>
              </article>
            );
          })}
          {lost.map((r) => <div className="lost-row" key={lineKey(r)}>
            Карточка недоступна и не входит в итог.
            <button type="button" className="bag-remove" onClick={() => editCart(r, "remove")}>Удалить</button>
          </div>)}
        </section>
        {rows.length > 0 && <aside className="receipt" aria-label="Стоимость корзины">
          <div className="receipt-head"><h2>Ваши покупки</h2><Giraffe portrait /></div>
          <div aria-live="polite" aria-busy={!quote && !failed}>
            {failed ? <p role="alert">Сумма временно недоступна. <button className="underline" onClick={retry}>Пересчитать</button></p>
              : !quote ? <p>Считаем стоимость…</p> : <>
                {Object.entries(quote.markets).map(([m, sum]) => <div key={m} data-cart-market={m}>
                  <span>{m}</span><b>{sum == null ? "Нет цены" : formatPrice(sum)}</b>
                </div>)}
                <div className="bag-total">
                  <span>{quote.missing ? "По известным ценам" : "Итого"}</span>
                  <strong data-cart-total>{quote.total === null ? "На площадке" : formatPrice(quote.total)}</strong>
                </div>
                {quote.missing > 0 && <p data-cart-unknown>Без цены или нет в наличии: {quote.missing} шт. В сумму не входят.</p>}
              </>}
          </div>
          <p className="receipt-note">Сумма без доставки, по ценам из карточек. Заказ и оплата — отдельно на каждой площадке. Проверьте цену и размер перед покупкой.</p>
        </aside>}
      </div>
    </div>
  );
}
