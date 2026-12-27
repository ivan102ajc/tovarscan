'use client';

import Link from "next/link";
import { ArrowRight, Camera, ChevronRight, Mic, Search, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { categories, marketplaceMeta, marketplaces, popularQueries, products } from "@/lib/mock-data";
import { ProductCard } from "@/components/product-card";

export default function HomePage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const featured = products.filter((product) => product.category === "Часы").slice(0, 8);

  const search = (value = query) => {
    const next = value.trim() || "часы";
    const history = JSON.parse(localStorage.getItem("tovarscan:history") || "[]") as string[];
    localStorage.setItem("tovarscan:history", JSON.stringify([next, ...history.filter((item) => item !== next)].slice(0, 8)));
    router.push(`/catalog?q=${encodeURIComponent(next)}`);
  };

  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <div className="eyebrow"><Sparkles size={13} style={{ display: "inline", verticalAlign: "-2px", marginRight: 6 }} /> Каталог без границ</div>
            <h1>Ищите <em>точнее.</em><br />Выбирайте лучше.</h1>
            <p className="hero-copy">ТоварСкан собирает отдельные предложения с пяти крупных площадок в одном спокойном каталоге. Без склеивания товаров — только реальные цены, продавцы и доставка.</p>
            <form className="hero-search" onSubmit={(event) => { event.preventDefault(); search(); }}>
              <Search size={20} color="#7c7c70" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Что вы хотите найти? Например, часы или зимнюю куртку" aria-label="Поиск по каталогу" />
              <button className="button button-dark button-lg" type="submit">Найти товары <ArrowRight size={16} /></button>
            </form>
            <div className="hero-actions"><button className="quick-action" onClick={() => alert("В демо-режиме загрузка фотографии отключена") }><Camera size={14} /> По фото</button><button className="quick-action" onClick={() => alert("В демо-режиме голосовой поиск отключён")}><Mic size={14} /> Голосом</button><Link className="quick-action" href="/catalog?q=часы">Открыть каталог <ChevronRight size={14} /></Link></div>
          </div>
          <div className="hero-note"><div className="hero-note-top"><span>КАК ЭТО РАБОТАЕТ</span><span>01 / 03</span></div><div className="hero-scan"><div className="scan-frame"><span /></div></div><div className="hero-note-bottom"><span>Один запрос.<br />Пять источников.</span><strong>100<br />отдельных предложений</strong></div></div>
        </div>
      </section>

      <section className="home-section">
        <div className="container">
          <div className="section-head"><div><div className="eyebrow">Начните с идеи</div><h2 className="section-title">Популярные запросы</h2></div><span className="muted" style={{ fontSize: 12 }}>Подсказки для быстрого старта</span></div>
          <div className="query-row">{popularQueries.map((item) => <button className="query-chip" key={item} onClick={() => search(item)}><Search size={13} />{item}</button>)}</div>
        </div>
      </section>

      <section className="home-section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="section-head"><div><div className="eyebrow">Все в одном месте</div><h2 className="section-title">Пять площадок — один взгляд</h2><p className="section-copy">Мы показываем каждое предложение отдельно, чтобы вы видели настоящую разницу в цене, продавце и сроках доставки.</p></div><Link className="button button-outline" href="/catalog?q=часы">Смотреть все <ArrowRight size={15} /></Link></div>
          <div className="marketplace-strip">{marketplaces.map((marketplace) => <Link className="marketplace-card" href={`/catalog?q=${encodeURIComponent(marketplace === "AliExpress Россия" ? "часы" : marketplace)}`} key={marketplace}><div className="marketplace-monogram">{marketplaceMeta[marketplace].short}</div><h3>{marketplace}</h3><p>{marketplaceMeta[marketplace].caption}</p><span className="marketplace-line" /></Link>)}</div>
        </div>
      </section>

      <section className="home-section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="section-head"><div><div className="eyebrow">Подборки</div><h2 className="section-title">Найдётся под ваш сценарий</h2></div></div>
          <div className="category-grid">{categories.map((category) => <Link className="category-card" href={`/catalog?q=${encodeURIComponent(category.name)}`} key={category.name}><img src={category.image} alt="" /><div className="category-overlay"><h3>{category.name}</h3><p>{category.description} · {category.count}</p></div></Link>)}</div>
        </div>
      </section>

      <section className="home-section" style={{ paddingTop: 0 }}>
        <div className="container"><div className="section-head"><div><div className="eyebrow">Сейчас смотрят</div><h2 className="section-title">Популярные часы</h2><p className="section-copy">Отдельные предложения с разных площадок — без объединения одинаковых товаров.</p></div><Link className="button button-outline" href="/catalog?q=часы">Все часы <ArrowRight size={15} /></Link></div><div className="product-grid">{featured.map((product) => <ProductCard key={product.id} product={product} />)}</div></div>
      </section>
    </>
  );
}
