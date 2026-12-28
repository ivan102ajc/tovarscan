"use client";
import { ChevronDown, X } from "lucide-react";
import { marketplaces, pluralizeProducts } from "@/lib/mock-data";
import { facetValues, type Filters } from "@/lib/filters";
import type { Product, Marketplace } from "@/lib/types";
import { Input } from "./ui/input";
const flags = {
  stock: "Только в наличии",
  sale: "Только со скидкой",
  fresh: "Новинки",
  reviews: "С отзывами",
  free: "Бесплатная доставка",
  pickup: "В пункт выдачи",
  courier: "Курьером",
};
function Group({
  title,
  children,
  open = false,
}: {
  title: string;
  children: React.ReactNode;
  open?: boolean;
}) {
  return (
    <details open={open}>
      <summary>
        {title}
        <ChevronDown size={16} />
      </summary>
      <div className="fields">{children}</div>
    </details>
  );
}
export function FiltersSidebar({
  offers,
  selected,
  change,
  f,
  set,
  reset,
  close,
  count,
  shown,
}: {
  offers: Product[];
  selected: Marketplace[];
  change: (m: Marketplace[]) => void;
  f: Filters;
  set: (p: Partial<Filters>) => void;
  reset: () => void;
  close: () => void;
  count: number;
  shown: boolean;
}) {
  const all = selected.length === marketplaces.length;
  const keys = [
    ...new Set(offers.flatMap((p) => Object.keys(p.characteristics))),
  ];
  const cat = f.facets.Категория;
  const relevant = cat?.length
    ? offers.filter((p) => cat.includes(p.category))
    : offers;
  const groups = [
    "Категория",
    "Бренд",
    "Размер",
    "Продавец",
    ...keys.filter(
      (k) => !["Бренд", "Категория", "Продавец", "Размер"].includes(k),
    ),
  ];
  function facet(k: string) {
    const values = Array.from(
      new Set(
        (k === "Категория" ? offers : relevant)
          .flatMap((p) => facetValues(p, k))
          .filter(Boolean),
      ),
    );
    if (!values.length || (k === "Категория" && values.length < 2)) return null;
    const active = f.facets[k] || [];
    function toggle(v: string) {
      const next = active.includes(v)
        ? active.filter((s) => s !== v)
        : [...active, v];
      set({ facets: { ...(k === "Категория" ? {} : f.facets), [k]: next } });
    }
    return (
      <Group key={k} title={k}>
        {values.map((v) => (
          <label key={v} className="check-row">
            <input
              type="checkbox"
              checked={active.includes(v)}
              onChange={() => toggle(v)}
            />
            {v}
          </label>
        ))}
      </Group>
    );
  }
  const flag = (k: keyof typeof flags) => (
    <label className="check-row" key={k}>
      <input
        type="checkbox"
        checked={f[k]}
        onChange={() => set({ [k]: !f[k] })}
      />
      {flags[k]}
    </label>
  );
  const numeric = (
    key: "min" | "max" | "count" | "discount",
    name: string,
    placeholder = name,
  ) => (
    <Input
      inputMode="numeric"
      aria-label={name}
      placeholder={placeholder}
      value={f[key]}
      onChange={(e) =>
        set({ [key]: e.target.value.replace(/\D/g, "").slice(0, 9) })
      }
    />
  );
  return (
    <aside
      aria-label="Фильтры каталога"
      className={"filters-panel " + (shown ? "shown" : "")}
    >
      <div className="filter-head">
        <b>Фильтры</b>
        <button onClick={reset}>Сбросить</button>
        <button className="mobile" onClick={close} aria-label="Закрыть фильтры">
          <X size={20} />
        </button>
      </div>
      <Group title="Площадки" open>
        <label className="check-row">
          <input
            type="checkbox"
            checked={all}
            onChange={() => change(all ? [] : marketplaces)}
          />
          Все площадки
        </label>
        {marketplaces.map((m) => (
          <label className="check-row" key={m}>
            <input
              type="checkbox"
              aria-label={m}
              checked={selected.includes(m)}
              onChange={() =>
                change(
                  selected.includes(m)
                    ? selected.filter((x) => x !== m)
                    : [...selected, m],
                )
              }
            />
            {m}
            <small aria-hidden>
              {offers.filter((p) => p.marketplace === m).length}
            </small>
          </label>
        ))}
      </Group>
      <Group title="Цена, ₽" open>
        <div className="flex gap-2">
          {numeric("min", "Цена от", "От")}
          {numeric("max", "Цена до", "До")}
        </div>
        {flag("sale")}
        {numeric("discount", "Скидка от, %")}
      </Group>
      <Group title="Рейтинг и отзывы" open>
        <select
          aria-label="Рейтинг"
          value={f.rating}
          onChange={(e) => set({ rating: e.target.value })}
        >
          <option value="">Любой рейтинг</option>
          {[4, 4.5, 4.7, 4.9].map((n) => (
            <option value={n} key={n}>
              От {String(n).replace(".", ",")} ★
            </option>
          ))}
        </select>
        {numeric("count", "Отзывов от")}
        {flag("reviews")}
      </Group>
      <Group title="Наличие и доставка" open>
        {flag("stock")}
        {flag("fresh")}
        <select
          aria-label="Срок доставки"
          value={f.days}
          onChange={(e) => set({ days: e.target.value })}
        >
          <option value="">Любой срок</option>
          <option value="0">Сегодня</option>
          <option value="1">Не позднее завтра</option>
          <option value="3">До трёх дней</option>
        </select>
        {flag("free")}
        {flag("pickup")}
        {flag("courier")}
      </Group>
      {groups.map(facet)}
      <button className="button button-dark mobile apply" onClick={close}>
        Показать · {pluralizeProducts(count)}
      </button>
    </aside>
  );
}
