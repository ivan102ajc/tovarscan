"use client";
import Link from "next/link";
import { useList, usePrice, flip, useProducts } from "@/lib/store";
import { formatPrice, productPath } from "@/lib/mock-data";
import type { Product } from "@/lib/types";
function PriceRule({ p, paused }: { p: Product; paused: boolean }) {
  const { current, set } = usePrice(p.id);
  const reached =
    !paused && p.inStock && p.price !== null && Number(current) >= p.price;
  return (
    <div className="price-rule">
      {p.images[0] ? (
        <img src={p.images[0]} referrerPolicy="no-referrer" alt="" />
      ) : (
        <span className="no-thumb">Без фото</span>
      )}
      <div>
        <Link href={productPath(p)}>{p.title}</Link>
        <p>
          {p.marketplace} · {formatPrice(p.price)}
        </p>
        {reached && <strong>Цена достигнута</strong>}
      </div>
      <label>
        Сообщить при цене до, ₽
        <input
          className="input"
          type="number"
          inputMode="numeric"
          min={1}
          value={current ?? ""}
          onChange={(e) => set(e.target.value.replace(/\D/g, "").slice(0, 9))}
          onBlur={() => {
            if (!Number(current))
              set(p.price === null ? undefined : String(p.price));
          }}
        />
      </label>
      <button onClick={() => set()}>Удалить</button>
    </div>
  );
}
export default function Settings() {
  const allProducts = useProducts();
  const rules = useList("alerts"),
    paused = useList("preferences").includes("pause");
  const items = allProducts.filter((p) =>
    rules.some((s) => s.startsWith(p.id + ":")),
  );
  return (
    <div className="container page-shell text-page">
      <div className="subpage-head">
        <h1>Уведомления о цене</h1>
      </div>
      <p>
        Задайте цену для каждого предложения. Когда она будет достигнута, на
        колокольчике появится отметка. Настройки сохраняются в этом браузере.
        Сравнение идёт с сохранённой ценой в каталоге, без фоновых рассылок и
        автоматической проверки площадок.
      </p>
      <label className="check-row my-5">
        <input
          type="checkbox"
          checked={!paused}
          onChange={() => flip("preferences", "pause")}
        />
        Показывать уведомления на сайте
      </label>
      {items.length ? (
        items.map((p) => <PriceRule key={p.id} p={p} paused={paused} />)
      ) : (
        <div className="empty-state">
          <h2>Нет отслеживаемых предложений</h2>
          <p>Откройте товар и нажмите «Следить за ценой».</p>
          <Link className="button button-dark" href="/catalog">
            Выбрать товар
          </Link>
        </div>
      )}
    </div>
  );
}
