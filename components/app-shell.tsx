"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useState } from "react";
import {
  Heart,
  History,
  Bell,
  ChartNoAxesColumn,
  LayoutGrid,
  ScanSearch,
} from "lucide-react";
import { useList } from "@/lib/store";
import {
  categories,
  catalogPath,
  marketplaces,
  products,
} from "@/lib/mock-data";
import { SearchBox } from "./search";
import type { Marketplace } from "@/lib/types";
export const Sources = createContext<{
  selected: Marketplace[];
  set: (v: Marketplace[]) => void;
}>({ selected: marketplaces, set: () => {} });
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [selected, set] = useState(marketplaces);
  const fav = useList("favorites"),
    comp = useList("compare"),
    alerts = useList("alerts"),
    paused = useList("preferences").includes("pause");
  const reached = paused
    ? 0
    : alerts.filter((rule) => {
        const [id, max] = rule.split(":");
        return products.some(
          (p) => p.id === id && p.inStock && p.price <= Number(max),
        );
      }).length;
  const links = [
    ["/favorites", "Избранное", Heart, fav.length],
    ["/compare", "Сравнение", ChartNoAxesColumn, comp.length],
    ["/history", "История", History, 0],
    ["/settings", "Уведомления", Bell, reached],
  ] as const;
  const active = pathname === "/" ? selected : marketplaces;
  return (
    <Sources.Provider value={{ selected, set }}>
      <header className="site-header">
        <div className="container">
          <div className="header-main">
            <Link className="logo" href="/" aria-label="ТоварСкан — главная">
              <ScanSearch size={40} strokeWidth={2.2} />
              ТоварСкан
            </Link>
            <Link className="catalog-button" href={catalogPath("", active)}>
              <LayoutGrid size={18} />
              Каталог
            </Link>
            <SearchBox key={pathname} selected={active} />
            <nav aria-label="Личный раздел">
              {links.map(([href, label, Icon, n]) => (
                <Link
                  aria-label={label}
                  key={href}
                  href={href}
                  aria-current={pathname === href ? "page" : undefined}
                  title={label}
                >
                  <Icon size={22} strokeWidth={1.9} />
                  <span>{label}</span>
                  {n > 0 && <b>{n}</b>}
                </Link>
              ))}
            </nav>
          </div>
          <div className="categories" aria-label="Категории товаров">
            <Link href={catalogPath("", active)}>Все категории</Link>
            {categories.map((c) => (
              <Link key={c.name} href={catalogPath(c.name, active)}>
                {c.name}
              </Link>
            ))}
            <span>Демо-каталог</span>
          </div>
        </div>
      </header>
      <main>{children}</main>
      <footer>
        <div className="container">
          <Link className="logo" href="/">
            <ScanSearch size={35} />
            ТоварСкан
          </Link>
          <div>
            <Link href="/catalog">Все товары</Link>
            <Link href="/settings">Уведомления о цене</Link>
            <Link href="/history">История поиска</Link>
          </div>
          <p>
            Демонстрационные предложения. Цены, фотографии, отзывы и условия
            покупки приведены для примера.
          </p>
        </div>
      </footer>
    </Sources.Provider>
  );
}
