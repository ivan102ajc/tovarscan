'use client';

import type { Category, Marketplace } from "@/lib/types";
import { marketplaces } from "@/lib/mock-data";

export type FilterState = {
  minPrice: string;
  maxPrice: string;
  minRating: number;
  discountOnly: boolean;
  freeDelivery: boolean;
  withReviews: boolean;
  brand: string;
};

const categoryOptions: Record<Category, { label: string; values: string[] }[]> = {
  Часы: [
    { label: "Тип часов", values: ["Механические", "Кварцевые", "Электронные", "Смарт-часы"] },
    { label: "Пол", values: ["Мужские", "Женские", "Унисекс"] },
    { label: "Материал корпуса", values: ["Нержавеющая сталь", "Алюминий"] },
    { label: "Функции", values: ["NFC", "GPS", "10 ATM"] },
  ],
  Одежда: [
    { label: "Размер", values: ["XS", "S", "M", "L", "XL"] },
    { label: "Сезон", values: ["Зима", "Демисезон", "Лето"] },
    { label: "Материал", values: ["Хлопок", "Полиэстер", "Меринос"] },
  ],
  Смартфоны: [
    { label: "Бренд", values: ["Apple", "Samsung", "Xiaomi", "Honor", "Google"] },
    { label: "Операционная система", values: ["iOS", "Android"] },
    { label: "Память", values: ["128 ГБ", "256 ГБ", "512 ГБ"] },
    { label: "Возможности", values: ["5G", "NFC"] },
  ],
  Кроссовки: [
    { label: "Сезон", values: ["Всесезонные", "Лето"] },
    { label: "Размер", values: ["36–39", "40–42", "43–45"] },
    { label: "Назначение", values: ["Повседневные", "Спортивные", "Трейловые"] },
  ],
};

export function FiltersSidebar({
  category,
  selectedMarketplaces,
  onMarketplacesChange,
  filters,
  onFiltersChange,
}: {
  category: Category;
  selectedMarketplaces: Marketplace[];
  onMarketplacesChange: (marketplaces: Marketplace[]) => void;
  filters: FilterState;
  onFiltersChange: (filters: FilterState) => void;
}) {
  const allSelected = selectedMarketplaces.length === marketplaces.length;
  const toggleMarketplace = (marketplace: Marketplace) => {
    if (selectedMarketplaces.includes(marketplace)) onMarketplacesChange(selectedMarketplaces.filter((item) => item !== marketplace));
    else onMarketplacesChange([...selectedMarketplaces, marketplace]);
  };

  const toggleAll = () => onMarketplacesChange(allSelected ? [] : marketplaces);
  const set = (patch: Partial<FilterState>) => onFiltersChange({ ...filters, ...patch });

  return (
    <aside className="filters-panel" aria-label="Фильтры каталога">
      <details className="filter-section" open>
        <summary>Площадки</summary>
        <div className="filter-options">
          <label className="check-row"><input type="checkbox" checked={allSelected} onChange={toggleAll} /> Все площадки <span className="muted">(100)</span></label>
          {marketplaces.map((marketplace) => <label className="check-row" key={marketplace}><input type="checkbox" checked={selectedMarketplaces.includes(marketplace)} onChange={() => toggleMarketplace(marketplace)} /> {marketplace}</label>)}
        </div>
      </details>
      <details className="filter-section" open>
        <summary>Цена, ₽</summary>
        <div className="price-fields"><input className="input" inputMode="numeric" placeholder="от" value={filters.minPrice} onChange={(event) => set({ minPrice: event.target.value })} /><input className="input" inputMode="numeric" placeholder="до" value={filters.maxPrice} onChange={(event) => set({ maxPrice: event.target.value })} /></div>
      </details>
      <details className="filter-section" open>
        <summary>Рейтинг и условия</summary>
        <div className="filter-options">
          {[4, 4.5].map((rating) => <label className="check-row" key={rating}><input type="radio" name="rating" checked={filters.minRating === rating} onChange={() => set({ minRating: rating })} /> от {rating} и выше</label>)}
          <label className="check-row"><input type="checkbox" checked={filters.discountOnly} onChange={(event) => set({ discountOnly: event.target.checked })} /> Только со скидкой</label>
          <label className="check-row"><input type="checkbox" checked={filters.freeDelivery} onChange={(event) => set({ freeDelivery: event.target.checked })} /> Бесплатная доставка</label>
          <label className="check-row"><input type="checkbox" checked={filters.withReviews} onChange={(event) => set({ withReviews: event.target.checked })} /> Есть отзывы</label>
          {filters.minRating > 0 && <button className="button button-ghost button-sm" onClick={() => set({ minRating: 0 })}>Сбросить рейтинг</button>}
        </div>
      </details>
      <details className="filter-section" open>
        <summary>Бренд и продавец</summary>
        <div className="filter-options"><input className="input" placeholder="Например, Casio" value={filters.brand} onChange={(event) => set({ brand: event.target.value })} /><label className="check-row"><input type="checkbox" /> Только в наличии</label><label className="check-row"><input type="checkbox" /> Доставка курьером</label><label className="check-row"><input type="checkbox" /> Новинки</label></div>
      </details>
      {categoryOptions[category].map((group) => <details className="filter-section" key={group.label}><summary>{group.label}</summary><div className="filter-options">{group.values.map((value) => <label className="check-row" key={value}><input type="checkbox" /> {value}</label>)}</div></details>)}
    </aside>
  );
}
