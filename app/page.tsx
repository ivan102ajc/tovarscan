"use client";
import { useContext, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Check,
  TrendingUp,
  ArrowUpRight,
} from "lucide-react";
import { Cards } from "@/components/product-card";
import { Giraffe } from "@/components/giraffe";
import { Sources } from "@/components/app-shell";
import {
  marketplaces,
  catalogPath,
  offers,
  popularQueries,
} from "@/lib/mock-data";
import { searchProducts } from "@/lib/search";
import { remember } from "@/lib/store";
const picks = [
  {
    title: "Время выбирать",
    text: "От механических часов до смарт-часов с GPS",
    query: "часы",
    label: "Смотреть часы",
    image: "106",
  },
  {
    title: "На своей волне",
    text: "Беспроводные наушники для музыки и звонков",
    query: "наушники",
    label: "Выбрать наушники",
    image: "101",
  },
  {
    title: "В ритме города",
    text: "Кроссовки на каждый день и для тренировок",
    query: "кроссовки",
    label: "Выбрать кроссовки",
    image: "91",
  },
];
const tabs = ["Популярное", "Скидки", "Новинки", "Рекомендуем"];
const editorial = [
  "ym103203286317",
  "ym4850547951",
  "ym5080074149",
  "ym241439927953772544",
  "mm700006237339_262673",
  "oz205186622",
  "ym6033197128",
  "wb420887690",
  "ym103759641014",
  "ym103736244720",
];
export default function Home() {
  const { selected, set } = useContext(Sources);
  const [tab, choose] = useState(0),
    [slide, turn] = useState(0);
  const promo = picks[slide];
  const pool = offers.filter(
    (p) => selected.includes(p.marketplace) && p.inStock !== false,
  );
  const top = editorial.flatMap((id) => pool.filter((p) => p.id === id));
  const list = [
    ...top,
    ...searchProducts(pool, "", "popular").filter((p) => !top.includes(p)),
  ];
  const items = [
    list,
    searchProducts(
      pool.filter((p) => p.discount > 0),
      "",
      "discount",
    ),
    searchProducts(
      pool.filter((p) => p.isNew),
      "",
      "new",
    ),
    searchProducts(
      pool.filter((p) => (p.rating ?? 0) >= 4.5),
      "",
      "rating",
    ),
  ][tab];
  const all = selected.length === marketplaces.length;
  return (
    <div className="container home">
      <section className={"promo slide" + slide} aria-label="Подборки товаров">
        <div className="promo-text" aria-live="polite">
          <span className="eyebrow">Выбор Жоры</span>
          <h1>{promo.title}</h1>
          <p>{promo.text}</p>
          <Link
            className="button button-dark"
            href={catalogPath(promo.query, selected)}
          >
            {promo.label}
            <ArrowRight size={18} />
          </Link>
        </div>
        <div className="lookout" key={slide}>
          <div className="find-of-day" aria-hidden="true">
            <img src={`/p/${promo.image}-0.webp`} alt="" />
          </div>
          <Giraffe />
        </div>
        <div className="dots">
          {picks.map((p, i) => (
            <button
              key={i}
              aria-pressed={i === slide}
              aria-label={p.title}
              onClick={() => turn(i)}
            />
          ))}
        </div>
        <div className="switch-slide">
          <button
            aria-label="Предыдущая подборка"
            onClick={() => turn((slide + 2) % 3)}
          >
            <ChevronLeft />
          </button>
          <button
            aria-label="Следующая подборка"
            onClick={() => turn((slide + 1) % 3)}
          >
            <ChevronRight />
          </button>
        </div>
      </section>
      <div className="queries">
        <strong>
          <TrendingUp size={18} />
          Часто ищут
        </strong>
        {popularQueries.map((q) => (
          <Link
            key={q}
            href={catalogPath(q, selected)}
            onClick={() => remember(q)}
          >
            {q}
          </Link>
        ))}
      </div>
      <p className="muted">
        Сохранённая подборка · для поиска на площадках введите название товара
      </p>
      <div className="home-title">
        <div className="tabs">
          {tabs.map((name, i) => (
            <button
              key={name}
              onClick={() => choose(i)}
              aria-pressed={tab === i}
            >
              {name}
            </button>
          ))}
        </div>
        <Link
          href={
            catalogPath("", selected) +
            [
              "&sort=popular",
              "&sort=discount&sale=1",
              "&sort=new&fresh=1",
              "&sort=rating&best=1",
            ][tab]
          }
        >
          Все товары <ArrowUpRight size={18} />
        </Link>
      </div>
      <div className="source-row">
        <button onClick={() => set(marketplaces)} aria-pressed={all}>
          Все площадки
        </button>
        {marketplaces.map((m) => (
          <button
            key={m}
            aria-pressed={selected.includes(m)}
            onClick={() =>
              set(
                selected.includes(m)
                  ? selected.filter((x) => x !== m)
                  : [...selected, m],
              )
            }
          >
            {selected.includes(m) && <Check size={15} />}
            {m}
          </button>
        ))}
      </div>
      {items.length ? (
        <Cards list={items.slice(0, 10)} />
      ) : (
        <div className="empty-state">
          <h2>
            {selected.length
              ? "В этой подборке нет товаров"
              : "Выберите площадки для поиска"}
          </h2>
          <button
            className="button button-dark"
            onClick={() => {
              set(marketplaces);
              choose(0);
            }}
          >
            Все площадки
          </button>
        </div>
      )}
      <div className="more">
        <Link className="button button-dark" href={catalogPath("", selected)}>
          Открыть каталог <ArrowRight size={17} />
        </Link>
      </div>
    </div>
  );
}
