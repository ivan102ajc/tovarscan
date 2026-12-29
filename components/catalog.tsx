"use client";
import { invalidEntry, marketplaceSearch, searchEntry } from "@/lib/market-links";
import { Sources } from "./app-shell";
import { AutomaticSearch, connectUrl, useAccess } from "./personal-access";
import { useContext, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Grid2X2, List, Search, SlidersHorizontal, X } from "lucide-react";
import {
  catalogPath,
  categories,
  marketplaces,
  pluralizeProducts,
} from "@/lib/mock-data";
import { photoKey } from "@/lib/photo";
import { searchProducts, sortLabels } from "@/lib/search";
import { defaults, filterOffers, type Filters } from "@/lib/filters";
import type { Marketplace, Product, SortOption } from "@/lib/types";
import { remember } from "@/lib/store";
import { SourceLinks, useMarketplaceSearch } from "./search-sources";
import { useResultPhotos } from "./use-result-photos";
import { Cards } from "./product-card";
import { FiltersSidebar } from "./filters-sidebar";
export function Catalog({
  connection,
  saved,
  offers: local,
  enabled,
  demo,
  raw,
  query,
  initial,
  photo,
  sortBy,
  mode,
}: {
  connection: string;
  saved: boolean;
  offers: Product[];
  enabled: boolean;
  demo: boolean;
  raw: string;
  query: string;
  initial: Marketplace[];
  photo: string[];
  sortBy: SortOption;
  mode: string;
}) {
  const router = useRouter();
  // Only accept pasted links once the submit handler can strip tracking.
  const access = useAccess();
  const interactive = access.ready;
  const [selected, change] = useState(initial),
    [f, set] = useState<Filters>({
      ...defaults,
      sale: mode === "sale",
      fresh: mode === "fresh",
      free: false,
      rating: mode === "best" ? "4.5" : "",
    }),
    [sort, order] = useState(sortBy),
    [rows, view] = useState(false),
    [shown, show] = useState(false),
    [refine, edit] = useState(query);
  const { setCatalog } = useContext(Sources);
  useEffect(() => {
    setCatalog(selected);
  }, [setCatalog, selected]);
  const reset = () => {
    set(defaults);
    change(marketplaces);
  };
  const patch = (p: Partial<Filters>) => set((s) => ({ ...s, ...p }));
  useEffect(() => {
    if (!shown) return;
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") show(false);
    }
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [shown]);
  const search = useMarketplaceSearch(
    demo || saved || photo.length ? "" : raw,
    selected,
    enabled && !demo && !photo.length,
    local,
  );
  const { offers } = search;
  const filtered = filterOffers(
    offers.filter((p) => selected.includes(p.marketplace)),
    f,
  );
  const results =
    sort === "relevance" && photo.length
      ? filtered.sort(
          (a, b) =>
            photo.indexOf(photoKey(a.images[0])) -
            photo.indexOf(photoKey(b.images[0])),
        )
      : searchProducts(filtered, query, sort);
  const photos = useResultPhotos(
    results,
    search.photoSession,
    search.tickets,
    search.providerWaiting > 0 || search.expired || search.blocked || search.limited || search.unverified || search.busy,
  );
  const headline = query
    ? query[0].toUpperCase() + query.slice(1)
    : photo.length
      ? "Похожие по фото"
      : demo
        ? "Каталог"
        : "Сохранённая подборка";
  return (
    <div className="container page-shell">
      {demo && (
        <div className="demo-notice">
          Демо-каталог · вымышленные условия и цены.{" "}
          <Link href={catalogPath(query, selected)}>
            Вернуться к предложениям площадок
          </Link>
        </div>
      )}
      <div className="catalog-heading">
        <div>
          <div className="subpage-head">
            <h1>{headline}</h1>
            <span className="result-count" aria-live="polite">
              {search.loading && !results.length
                ? "Ищем на площадках…"
                : search.live &&
                    !results.length &&
                    search.failed.length === selected.length &&
                    selected.length
                  ? "Нет ответа"
                  : pluralizeProducts(results.length)}
              {search.live &&
                results.length > 0 &&
                search.loading &&
                " · ищем ещё…"}
              {!demo &&
                !photo.length &&
                raw &&
                !search.active &&
                !results.some((p) => p.online) &&
                results.length > 0 &&
                " в подборке"}
            </span>
            {search.live &&
              offers.length > 0 &&
              selected.length > 0 &&
              !search.loading && (
                <button
                  type="button"
                  className="search-now"
                  onClick={search.refresh}
                >
                  Обновить
                </button>
              )}
            {saved && raw && (
              <Link className="search-now" href={catalogPath(raw, selected)}>
                Искать на площадках
              </Link>
            )}
            {access.ready && search.canStart && !access.sid && (
              access.supported ? (
                <button
                  type="button"
                  className="search-now"
                  aria-haspopup="dialog"
                  aria-controls="connect"
                  onClick={() => document.querySelector<HTMLDialogElement>("dialog#connect")?.showModal()}
                >
                  <Search size={16} aria-hidden="true" /> Расширить поиск
                </button>
              ) : (
                <a className="search-now" href={connectUrl(raw, selected)} rel="noreferrer">
                  Расширить поиск ↗
                </a>
              )
            )}
            {access.sid && search.canStart && (
              <button
                type="button"
                className="search-now"
                aria-describedby="personal-scope"
                onClick={search.start}
              >
                <Search size={16} aria-hidden="true" /> Искать через PriceAPI
              </button>
            )}
          </div>
          {access.sid && search.canStart && (
            <p className="muted" id="personal-scope">
              {connection === "ready" && "Вы вошли. "}
              Разовый поиск за счёт бесплатного лимита: {search.targets.join(", ")}.
              {photos.enabled && " Для недостающих фото — до 6 дополнительных запросов."}
            </p>
          )}
          {access.sid && !demo && !photo.length && !search.expired && !saved && (
            <AutomaticSearch photos={photos.enabled} />
          )}
          {search.categoryResults && (
            <p className="muted">
              Яндекс Маркет: часть выдачи — из открытого раздела.{" "}
              <a className="underline" data-full-search="yandex"
                href={marketplaceSearch("Яндекс Маркет", raw)}
                target="_blank" rel="noopener noreferrer">
                Искать на всём Маркете ↗
              </a>
            </p>
          )}
          {raw !== query && (
            <p className="muted">
              Исправили запрос «{raw}» на «{query}»
            </p>
          )}
          {photo.length > 0 && (
            <p className="muted">
              Сходство по цветам и форме, без распознавания модели.
            </p>
          )}
        </div>
        <form
          className="refinement"
          action="/catalog"
          method="get"
          onSubmit={(e) => {
            e.preventDefault();
            const entry = searchEntry(refine, selected);
            if (!entry) {
              const field = e.currentTarget.querySelector<HTMLInputElement>('input[name="q"]');
              field?.setCustomValidity(invalidEntry);
              field?.reportValidity();
              return;
            }
            const {query: text, sources, fromLink} = entry;
            remember(text);
            if (!demo) access.submit(fromLink ? "" : text, sources);
            if (fromLink) edit(text);
            const path =
              catalogPath(text, sources) + (demo ? "&demo=1" : "");
            if (path === location.pathname + location.search && (search.live || search.active))
              window.dispatchEvent(new Event("tovarscan:repeat"));
            else router.push(path);
          }}
        >
          <Search size={18} />
          {selected.length !== marketplaces.length && (
            <input type="hidden" name="sources" value={selected.join(",")} />
          )}
          <input
            name="q"
            aria-label="Уточнить запрос"
            disabled={!interactive}
            maxLength={2000}
            value={refine}
            onChange={(e) => {
              e.target.setCustomValidity("");
              edit(e.target.value);
            }}
            placeholder="Бренд, модель, характеристика"
          />
          <button type="submit" disabled={!interactive}>Уточнить</button>
        </form>
      </div>
      <div className="results-layout">
        <FiltersSidebar
          offers={offers}
          selected={selected}
          change={change}
          f={f}
          set={patch}
          reset={reset}
          close={() => show(false)}
          count={results.length}
          shown={shown}
        />
        <section className="min-w-0">
          <div className="results-toolbar">
            <button
              className="mobile"
              aria-label="Фильтры"
              onClick={() => show(true)}
            >
              <SlidersHorizontal size={17} />
              Фильтры
            </button>
            <select
              aria-label="Сортировка"
              value={sort}
              onChange={(e) => order(e.target.value as SortOption)}
            >
              {Object.entries(sortLabels).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </select>
            <div className="view-toggle">
              <button
                aria-label="Плитка"
                onClick={() => view(false)}
                aria-pressed={!rows}
              >
                <Grid2X2 size={19} />
              </button>
              <button
                aria-label="Список"
                onClick={() => view(true)}
                aria-pressed={rows}
              >
                <List size={20} />
              </button>
            </div>
          </div>
          <div
            className="selected"
            data-live-pending={search.live ? search.waiting : undefined}
            data-personal-pending={search.photoSession ? search.waiting : undefined}
          >
            {selected.map((m) => {
              const direct = (search.live || search.active) && search.failed.includes(m) && offers.length > 0;
              return (
                <span className="source-pill" key={m}>
                  {direct && (
                    <a
                      href={marketplaceSearch(m, raw)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Открыть поиск на ${m}`}
                      title={`Нет ответа. Открыть поиск на ${m}`}
                    >
                      {m} <span aria-hidden="true">↗</span>
                    </a>
                  )}
                  <button
                    type="button"
                    aria-label={"Исключить " + m}
                    title={"Исключить " + m}
                    onClick={() => change(selected.filter((x) => x !== m))}
                  >
                    {!direct && m}
                    {!direct && (search.live || search.active) && <small>{search.status(m)}</small>}
                    <X size={13} />
                  </button>
                </span>
              );
            })}
            {Object.entries(f.facets).flatMap(([k, values]) =>
              values.map((v) => (
                <button
                  key={k + v}
                  onClick={() =>
                    patch({
                      facets: {
                        ...f.facets,
                        [k]: values.filter((x) => x !== v),
                      },
                    })
                  }
                >
                  {k}: {v}
                  <X size={13} />
                </button>
              )),
            )}
            {(selected.length !== marketplaces.length ||
              JSON.stringify(f) !== JSON.stringify(defaults)) && (
              <button onClick={reset}>Сбросить всё</button>
            )}
          </div>
          {!photo.length && !demo && (
            <SourceLinks
              connection={connection}
              raw={raw}
              selected={selected}
              empty={
                !results.length &&
                !offers.some((p) => selected.includes(p.marketplace))
              }
              search={search}
              photos={photos}
            />
          )}
          {results.length ? (
            <Cards
              list={photos.items}
              rows={rows}
              pendingPhotos={photos.pending}
            />
          ) : search.live &&
            selected.length > 0 &&
            offers.length === 0 ? null : search.loading ? (
            <p className="muted" role="status">
              Загружаем предложения…
            </p>
          ) : (
            <div className="empty-state empty-results">
              <h2>
                {!selected.length
                  ? "Выберите хотя бы одну площадку"
                  : offers.length
                    ? "Нет товаров с такими фильтрами"
                    : (search.active || search.live) &&
                        search.failed.length === selected.length
                      ? "Поиск временно недоступен"
                      : demo || !raw || photo.length
                        ? "По вашему запросу ничего не найдено"
                        : search.active || search.live
                          ? "В полученных ответах нет совпадений"
                          : "Попробуйте другой запрос"}
              </h2>
              {(selected.length !== marketplaces.length ||
                JSON.stringify(f) !== JSON.stringify(defaults)) && (
                <button className="button button-outline" onClick={reset}>
                  Убрать фильтры
                </button>
              )}
              <div className="flex gap-3 justify-center flex-wrap">
                {categories.slice(0, demo ? 5 : 10).map((c) => (
                  <Link
                    className="underline"
                    href={
                      catalogPath(c.name, selected) + (demo ? "&demo=1" : "")
                    }
                    key={c.name}
                  >
                    {c.name}
                  </Link>
                ))}
              </div>
            </div>
          )}
          {search.live && search.failed.length > 0 && offers.length > 0 && (
            <div className="live-retry">
              <span>Нет ответа: {search.failed.join(", ")}</span>
              <button
                type="button"
                className="underline"
                onClick={search.retry}
              >
                Повторить поиск
              </button>
            </div>
          )}
          {search.extraMore.length > 0 && !search.providerWaiting && !search.expired && !search.blocked && !search.limited && !search.unverified && !search.busy && (
            <button
              type="button"
              className="button button-outline show-more"
              onClick={search.loadExtra}
            >
              {search.photoSession ? "Показать ещё через PriceAPI · бесплатный лимит" : "Показать ещё"}
            </button>
          )}
          {search.more.length > 0 && (
            <button
              type="button"
              className="button button-outline show-more"
              onClick={search.loadMore}
            >
              Показать ещё
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
