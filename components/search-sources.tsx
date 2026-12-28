"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Search } from "lucide-react";
import type { Marketplace, Product } from "@/lib/types";
import type { SourcePage } from "@/lib/priceapi";
import { marketplaceSearch, markets } from "@/lib/market-links";
import { refreshPinned } from "@/lib/store";
import { remoteQuery } from "@/lib/search";

// Catalog is keyed by its URL. Only user-selected sources are contacted, never on prefetch.
type Loaded = Omit<SourcePage, "state"> & {
  state: SourcePage["state"] | "loading";
  page: number;
};
type Sources = Partial<Record<Marketplace, Loaded>>;
export function useMarketplaceSearch(
  query: string,
  selected: Marketplace[],
  enabled: boolean,
  local: Product[],
) {
  const q = remoteQuery(query);
  const active = enabled && !!q;
  const [results, update] = useState<Sources>({});
  const running = useRef(new Map<Marketplace, AbortController>());
  useEffect(
    () => () => {
      for (const r of running.current.values()) r.abort();
      running.current.clear();
    },
    [],
  );
  async function load(m: Marketplace, page: number) {
    if (!active || running.current.has(m)) return;
    const abort = new AbortController();
    running.current.set(m, abort);
    const items = results[m]?.items || [];
    update((old) => ({
      ...old,
      [m]: { state: "loading", page, items, more: false },
    }));
    let response: SourcePage;
    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ marketplace: m, query: q, page }),
        signal: abort.signal,
      });
      if (!res.ok) throw Error();
      response = await res.json();
      if (!Array.isArray(response.items)) throw Error();
    } catch {
      response = { state: "error", items: [], more: false };
    }
    if (abort.signal.aborted) return;
    running.current.delete(m);
    if (response.items.length) refreshPinned(response.items);
    const next = new Map([...items, ...response.items].map((p) => [p.id, p]));
    update((old) => ({
      ...old,
      [m]: { ...response, page, items: [...next.values()] },
    }));
  }
  useEffect(() => {
    if (!active) return;
    for (const m of selected) if (!results[m]) void load(m, 1);
  }, [selected, active, results]);
  const current = selected.map((m) => results[m]);
  const loading = active && current.some((r) => !r || r.state === "loading");
  const more = selected.filter((m) => results[m]?.more);
  const failed = active
    ? selected.filter((m) => {
        const r = results[m];
        return r && !["loading", "ok", "partial"].includes(r.state);
      })
    : [];
  const online = markets.flatMap((m) => results[m]?.items || []);
  // Replace only the exact same source URL and seller, never a similar title or SKU.
  const offers = online.length
    ? [
        ...online,
        ...local.filter(
          (s) =>
            !online.some(
              (p) =>
                p.productUrl === s.productUrl &&
                p.seller === s.seller &&
                p.marketplace === s.marketplace,
            ),
        ),
      ]
    : local;
  return {
    offers,
    active,
    loading,
    failed,
    partial: active && current.some((r) => r?.state === "partial"),
    more,
    loadMore: () => more.forEach((m) => void load(m, results[m]!.page + 1)),
    retry: () => failed.forEach((m) => void load(m, results[m]!.page)),
  };
}
export function SourceLinks({
  raw,
  selected,
  empty,
  search,
}: {
  raw: string;
  selected: Marketplace[];
  empty: boolean;
  search: ReturnType<typeof useMarketplaceSearch>;
}) {
  if (!raw || !selected.length) return null;
  const { active, failed, loading, partial, retry } = search;
  const unavailable = failed.length === selected.length;
  const status = !active
    ? empty
      ? "В сохранённой подборке совпадений нет"
      : "Показаны товары из сохранённой подборки"
    : loading
      ? "Ищем на выбранных площадках…"
      : unavailable
        ? "Не удалось получить ответы площадок"
        : failed.length
          ? "Ответили не все площадки"
          : partial
            ? "Часть предложений не удалось проверить"
            : "Поиск по площадкам завершён";
  return (
    <aside
      className={"source-hub" + (empty ? " prominent" : "")}
      aria-label="Поиск на площадках"
    >
      <div className="source-info">
        <Search size={19} aria-hidden="true" />
        <div role="status">
          <strong>{status}</strong>
          {!active && (
            <p>
              Полные каталоги не подключены. Откройте тот же запрос на площадке:
            </p>
          )}
          {failed.length > 0 && (
            <p>
              Нет ответа: {failed.join(", ")}.{" "}
              <button onClick={retry}>Повторить поиск</button>
            </p>
          )}
          {active && !loading && !unavailable && (
            <p>
              Предложения из поиска отмечены отдельно. Можно продолжить на сайте
              продавца.
            </p>
          )}
        </div>
      </div>
      <div className="source-links">
        {selected.map((m) => (
          <a
            href={marketplaceSearch(m, raw)}
            target="_blank"
            rel="noopener noreferrer"
            data-search-market={m}
            key={m}
            aria-label={`Искать «${raw}» на ${m}`}
          >
            {m}
            <ArrowUpRight size={15} />
          </a>
        ))}
      </div>
    </aside>
  );
}
