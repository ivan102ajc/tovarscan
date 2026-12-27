'use client';

import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Grid2X2, List, Search, SlidersHorizontal, X } from "lucide-react";
import { FiltersSidebar, type FilterState } from "@/components/filters-sidebar";
import { ProductCard } from "@/components/product-card";
import { marketplaces, products, pluralizeProducts } from "@/lib/mock-data";
import { searchProducts } from "@/lib/search";
import type { Category, Marketplace, SortOption } from "@/lib/types";

const initialFilters: FilterState = { minPrice: "", maxPrice: "", minRating: 0, discountOnly: false, freeDelivery: false, withReviews: false, brand: "" };
const sortLabels: Record<SortOption, string> = { relevance: "По релевантности", popular: "По популярности", cheap: "Сначала дешёвые", expensive: "Сначала дорогие", discount: "По размеру скидки", rating: "По рейтингу", reviews: "По отзывам", delivery: "По скорости доставки", new: "По новизне" };

function categoryFromQuery(query: string): Category {
  const value = query.toLocaleLowerCase("ru-RU");
  if (value.includes("куртк") || value.includes("одежд") || value.includes("пальто")) return "Одежда";
  if (value.includes("телефон") || value.includes("смартфон") || value.includes("iphone")) return "Смартфоны";
  if (value.includes("кроссов")) return "Кроссовки";
  return "Часы";
}

function titleFromQuery(query: string) {
  const trimmed = query.trim() || "часы";
  return trimmed.charAt(0).toLocaleUpperCase("ru-RU") + trimmed.slice(1);
}

function CatalogView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const query = searchParams.get("q") || "часы";
  const [refinement, setRefinement] = useState(query);
  const [selectedMarketplaces, setSelectedMarketplaces] = useState<Marketplace[]>(marketplaces);
  const [filters, setFilters] = useState<FilterState>(initialFilters);
  const [sort, setSort] = useState<SortOption>("relevance");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [mobileFilters, setMobileFilters] = useState(false);

  const results = useMemo(() => {
    const searched = searchProducts(products.filter((product) => selectedMarketplaces.includes(product.marketplace)), query, sort);
    return searched.filter((product) => {
      const minPrice = Number(filters.minPrice) || 0;
      const maxPrice = Number(filters.maxPrice) || Infinity;
      const brand = filters.brand.trim().toLocaleLowerCase("ru-RU");
      const brandMatches = !brand || Object.values(product.characteristics).some((value) => value.toLocaleLowerCase("ru-RU").includes(brand));
      return product.price >= minPrice && product.price <= maxPrice && product.rating >= filters.minRating && (!filters.discountOnly || product.discount > 0) && (!filters.freeDelivery || product.isFreeDelivery) && (!filters.withReviews || product.reviewsCount > 0) && brandMatches;
    });
  }, [filters, query, selectedMarketplaces, sort]);

  const submitRefinement = (event: React.FormEvent) => {
    event.preventDefault();
    const next = refinement.trim() || "часы";
    const history = JSON.parse(localStorage.getItem("tovarscan:history") || "[]") as string[];
    localStorage.setItem("tovarscan:history", JSON.stringify([next, ...history.filter((item) => item !== next)].slice(0, 8)));
    router.push(`/catalog?q=${encodeURIComponent(next)}`);
  };

  const clearFilters = () => { setFilters(initialFilters); setSelectedMarketplaces(marketplaces); };
  const activeFilters = [filters.minPrice && `от ${filters.minPrice} ₽`, filters.maxPrice && `до ${filters.maxPrice} ₽`, filters.minRating && `рейтинг от ${filters.minRating}`, filters.discountOnly && "со скидкой", filters.freeDelivery && "бесплатная доставка", filters.brand && filters.brand, selectedMarketplaces.length !== marketplaces.length && `${selectedMarketplaces.length} площадки`].filter(Boolean) as string[];

  return (
    <div className="page-shell">
      <div className="container">
        <div className="subpage-head" style={{ paddingTop: 6 }}><div><div className="eyebrow">Поиск по пяти площадкам</div><h1>{titleFromQuery(query)}</h1></div><div className="muted" style={{ fontSize: 12 }}>{pluralizeProducts(results.length)} · каждое предложение отдельно</div></div>
        <div style={{ margin: "18px 0 24px" }}><form className="header-search" style={{ width: "100%", maxWidth: "none" }} onSubmit={submitRefinement}><Search size={16} color="#97978d" /><input value={refinement} onChange={(event) => setRefinement(event.target.value)} placeholder="Уточните запрос: бренд, размер или модель" aria-label="Уточнить запрос" /><button className="search-submit" type="submit">Уточнить</button></form></div>
        <div className="results-layout">
          <div className={mobileFilters ? "filters-open" : "filters-closed"}><FiltersSidebar category={categoryFromQuery(query)} selectedMarketplaces={selectedMarketplaces} onMarketplacesChange={setSelectedMarketplaces} filters={filters} onFiltersChange={setFilters} /></div>
          <section>
            <div className="results-toolbar"><div className="results-toolbar-left"><h2>{titleFromQuery(query)}</h2><span className="result-count">{pluralizeProducts(results.length)}</span></div><div className="toolbar-controls"><button className="button button-outline button-sm" onClick={() => setMobileFilters((value) => !value)}><SlidersHorizontal size={14} /> Фильтры</button><select className="select" value={sort} onChange={(event) => setSort(event.target.value as SortOption)} aria-label="Сортировка">{Object.entries(sortLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select><div className="view-toggle"><button className={`view-button ${view === "grid" ? "active" : ""}`} onClick={() => setView("grid")} aria-label="Плитка"><Grid2X2 size={15} /></button><button className={`view-button ${view === "list" ? "active" : ""}`} onClick={() => setView("list")} aria-label="Список"><List size={15} /></button></div></div></div>
            {activeFilters.length > 0 && <div className="applied-filters">{activeFilters.map((filter) => <span className="applied-filter" key={filter}>{filter}<X size={12} /></span>)}<button className="button button-ghost button-sm" onClick={clearFilters}>Сбросить всё</button></div>}
            {results.length > 0 ? <div className={`product-grid ${view === "list" ? "list-view" : ""}`}>{results.map((product) => <ProductCard key={product.id} product={product} />)}</div> : <div className="empty-state"><div><div className="logo-mark" style={{ margin: "0 auto" }}>ТС</div><h2>По вашему запросу ничего не найдено</h2><p>Попробуйте убрать часть фильтров, изменить запрос или посмотреть популярные товары из каталога.</p><div style={{ display: "flex", justifyContent: "center", gap: 8, flexWrap: "wrap" }}><button className="button button-outline" onClick={clearFilters}>Убрать фильтры</button><button className="button button-dark" onClick={() => router.push("/catalog?q=часы")}>Показать популярное</button></div></div></div>}
          </section>
        </div>
      </div>
      <style jsx>{`.filters-closed { display: block; } .filters-open { display: block; } @media (max-width: 800px) { .filters-closed { display: none; } }`}</style>
    </div>
  );
}

export default function CatalogPage() {
  return <Suspense fallback={<div className="page-shell"><div className="container"><div className="empty-state"><p>Загружаем каталог…</p></div></div></div>}><CatalogView /></Suspense>;
}
