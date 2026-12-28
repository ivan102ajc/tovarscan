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
import { useList, useProducts } from "@/lib/store";
import { categories, catalogPath, marketplaces } from "@/lib/mock-data";
import { useAccess } from "./personal-access";
import { ColorScheme } from "./color-scheme";
import { SearchBox } from "./search";
import type { Marketplace } from "@/lib/types";
export const Sources = createContext<{
  selected: Marketplace[];
  set: (v: Marketplace[]) => void;
  setCatalog: (v: Marketplace[]) => void;
}>({ selected: marketplaces, set: () => {}, setCatalog: () => {} });
export function AppShell({ children }: { children: React.ReactNode }) {
  const allProducts = useProducts();
  const pathname = usePathname();
  const [selected, set] = useState(marketplaces);
  const [catalog, setCatalog] = useState(marketplaces);
  const { sid, auto, expired } = useAccess();
  const fav = useList("favorites"),
    comp = useList("compare"),
    alerts = useList("alerts"),
    paused = useList("preferences").includes("pause");
  const reached = paused
    ? 0
    : alerts.filter((rule) => {
        const [id, max] = rule.split(":");
        return allProducts.some(
          (p) =>
            p.id === id &&
            p.inStock &&
            p.price !== null &&
            p.price <= Number(max),
        );
      }).length;
  const links = [
    ["/favorites", "Избранное", Heart, fav.length],
    ["/compare", "Сравнение", ChartNoAxesColumn, comp.length],
    ["/history", "История", History, 0],
    ["/settings", "Уведомления", Bell, reached],
  ] as const;
  const active =
    pathname === "/"
      ? selected
      : pathname === "/catalog"
        ? catalog
        : marketplaces;
  return (
    <Sources.Provider value={{ selected, set, setCatalog }}>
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
            <ColorScheme />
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
            <Link
              className="access-entry"
              href="/catalog#connect"
              aria-haspopup="dialog"
              onClick={(event) => {
                if (
                  event.button !== 0 ||
                  event.metaKey ||
                  event.ctrlKey ||
                  event.shiftKey ||
                  event.altKey
                )
                  return;
                const panel =
                  document.querySelector<HTMLDialogElement>("dialog#connect");
                if (!panel) return;
                event.preventDefault();
                panel.showModal();
              }}
            >
              {sid
                ? auto
                  ? "Поиск включён"
                  : "Мой PriceAPI"
                : expired
                  ? "Войти снова"
                  : "Настройки поиска"}
            </Link>
            {categories.map((c) => (
              <Link
                key={c.name}
                prefetch={false}
                href={catalogPath(c.name, active)}
              >
                {c.name}
              </Link>
            ))}
            <span title="Дата сохранённой подборки, не дата обновления цены">
              Подборка на{" "}
              {new Date(allProducts[0].updatedAt).toLocaleDateString("ru-RU", {
                timeZone: "Europe/Moscow",
                day: "numeric",
                month: "short",
              })}
            </span>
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
            Подборка не охватывает все товары площадок. Проверьте цену и наличие
            перед покупкой. Условия зависят от региона и способа оплаты.{" "}
            <Link className="underline" href="/catalog?demo=1">
              Демо-каталог
            </Link>
          </p>
        </div>
      </footer>
    </Sources.Provider>
  );
}
