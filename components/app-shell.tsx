'use client';

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Heart, History, Search, SlidersHorizontal, Sparkles, Trophy, GitCompareArrows } from "lucide-react";
import { useEffect, useState } from "react";
import { categories } from "@/lib/mock-data";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [favoritesCount, setFavoritesCount] = useState(0);
  const [compareCount, setCompareCount] = useState(0);
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    const sync = () => {
      try {
        setFavoritesCount(JSON.parse(localStorage.getItem("tovarscan:favorites") || "[]").length);
        setCompareCount(JSON.parse(localStorage.getItem("tovarscan:compare") || "[]").length);
      } catch {
        setFavoritesCount(0);
        setCompareCount(0);
      }
    };
    sync();
    window.addEventListener("tovarscan:storage", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("tovarscan:storage", sync);
      window.removeEventListener("storage", sync);
    };
  }, [pathname]);

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    const value = query.trim() || "часы";
    const history = JSON.parse(localStorage.getItem("tovarscan:history") || "[]") as string[];
    localStorage.setItem("tovarscan:history", JSON.stringify([value, ...history.filter((item) => item !== value)].slice(0, 8)));
    router.push(`/catalog?q=${encodeURIComponent(value)}`);
  };

  const isActive = (href: string) => pathname === href || (href !== "/" && pathname.startsWith(href));

  return (
    <>
      <header className="site-header">
        <div className="container">
          <div className="header-main">
            <Link href="/" className="logo" aria-label="ТоварСкан — на главную">
              <span className="logo-mark">ТС</span>
              <span>ТоварСкан</span>
            </Link>
            <form className="header-search" onSubmit={submitSearch}>
              <Search size={16} color="#97978d" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Что вы хотите найти? Например, часы или зимнюю куртку" aria-label="Поиск товаров" />
              <button className="search-submit" type="submit">Найти</button>
            </form>
            <button className="mobile-toggle" onClick={() => setNavOpen((value) => !value)} aria-label="Открыть меню"><SlidersHorizontal size={19} /></button>
            <nav className={`header-nav ${navOpen ? "is-open" : ""}`} aria-label="Основная навигация">
              <Link className={`nav-link ${isActive("/favorites") ? "active" : ""}`} href="/favorites"><Heart size={16} /><span>Избранное</span>{favoritesCount > 0 && <b className="nav-count">{favoritesCount}</b>}</Link>
              <Link className={`nav-link ${isActive("/compare") ? "active" : ""}`} href="/compare"><GitCompareArrows size={16} /><span>Сравнение</span>{compareCount > 0 && <b className="nav-count">{compareCount}</b>}</Link>
              <Link className={`nav-link ${isActive("/history") ? "active" : ""}`} href="/history"><History size={16} /><span>История</span></Link>
            </nav>
          </div>
          <div className="header-categories" aria-label="Категории товаров">
            <Link className="category-link" href="/catalog?q=часы">Все категории</Link>
            {categories.map((category) => <Link className="category-link" href={`/catalog?q=${encodeURIComponent(category.name)}`} key={category.name}>{category.name}</Link>)}
            <Link className="category-link" href="/settings">Уведомления о цене</Link>
          </div>
        </div>
      </header>
      <main>{children}</main>
      <footer className="site-footer">
        <div className="container">
          <div className="footer-grid">
            <div className="footer-brand">
              <Link href="/" className="logo"><span className="logo-mark">ТС</span><span>ТоварСкан</span></Link>
              <p>Один поиск — отдельные предложения с пяти площадок. Выбирайте продавца и завершайте покупку там, где нашли товар.</p>
            </div>
            <div className="footer-col"><strong>Навигация</strong><Link href="/catalog?q=часы">Каталог</Link><Link href="/favorites">Избранное</Link><Link href="/compare">Сравнение</Link></div>
            <div className="footer-col"><strong>Площадки</strong><span>Wildberries</span><span>Ozon</span><span>Яндекс Маркет</span></div>
            <div className="footer-col"><strong>Сервис</strong><Link href="/history">История поиска</Link><Link href="/settings">Настройки</Link><span>Поддержка</span></div>
          </div>
          <div className="footer-bottom"><span>© 2026 ТоварСкан</span><span><Sparkles size={12} style={{ display: "inline", verticalAlign: "-2px" }} /> Демонстрационный каталог</span></div>
        </div>
      </footer>
      <style jsx>{`
        @media (max-width: 800px) {
          .header-nav { display: none; position: absolute; left: 14px; right: 14px; top: 72px; padding: 8px; border: 1px solid var(--line); border-radius: 14px; background: var(--surface); box-shadow: var(--shadow); }
          .header-nav.is-open { display: flex; }
          .header-nav .nav-link span:not(.nav-count) { display: inline; }
          .mobile-toggle { display: grid; place-items: center; }
        }
      `}</style>
    </>
  );
}
