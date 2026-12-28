"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Search } from "lucide-react";
import type { Marketplace, Product } from "@/lib/types";
import type { SourcePage } from "@/lib/priceapi";
import { marketplaceSearch, markets } from "@/lib/market-links";
import { refreshPinned, withSavedImages } from "@/lib/store";
import { ConnectionActions, useAccess } from "./personal-access";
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
  const access = useAccess();
  const [armed, arm] = useState("");
  const [spent, account] = useState(0);
  const personal = !!access.sid && armed === access.sid;
  const active = (enabled || personal) && !!q;
  const [results, update] = useState<Sources>({});
  const [tickets, setTickets] = useState<Record<string, string>>({});
  const running = useRef(new Map<Marketplace, AbortController>());
  useEffect(() => {
    arm("");
    update({});
    account(0);
    setTickets({});
    return () => {
      for (const r of running.current.values()) r.abort();
      running.current.clear();
    };
  }, [access.sid]);
  useEffect(() => {
    if (q && access.sid && access.take(query, selected)) arm(access.sid);
  }, [query, selected, access, q]);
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
        body: JSON.stringify({
          marketplace: m,
          query: q,
          page,
          ...(personal ? { session: access.sid } : {}),
        }),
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
    if (response.cost) account((old) => old + response.cost!);
    if (personal && response.tickets)
      setTickets((prev) => ({ ...prev, ...response.tickets }));
    if (response.items.length) {
      response.items = withSavedImages(response.items);
      refreshPinned(response.items);
    }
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
  const online = active ? markets.flatMap((m) => results[m]?.items || []) : [];
  const states = current.map((v) => v?.state);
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
    tickets,
    photoSession: personal ? access.sid : "",
    spent,
    canStart: !active && !!q,
    start: () => arm(access.sid),
    expired: states.includes("auth"),
    blocked: states.includes("plan"),
    limited: states.includes("limit"),
    pending: states.includes("pending"),
    active,
    loading,
    failed,
    partial: active && current.some((r) => r?.state === "partial"),
    more,
    loadMore: () => more.forEach((m) => void load(m, results[m]!.page + 1)),
    retry: () =>
      failed
        .filter((m) =>
          ["pending", "error", "partial"].includes(results[m]!.state),
        )
        .forEach((m) => void load(m, results[m]!.page)),
  };
}
export function SourceLinks({
  connection,
  photos,
  raw,
  selected,
  empty,
  search,
}: {
  connection: string;
  photos: ReturnType<typeof import("./use-result-photos").useResultPhotos>;
  raw: string;
  selected: Marketplace[];
  empty: boolean;
  search: ReturnType<typeof useMarketplaceSearch>;
}) {
  if (!selected.length) return null;
  const { active, failed, loading, partial, retry } = search;
  const unavailable = failed.length === selected.length;
  const status = !raw
    ? "Поиск на маркетплейсах"
    : !active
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
      id="connect"
      className={"source-hub" + (empty ? " prominent" : "")}
      aria-label="Поиск на площадках"
    >
      <div className="source-info">
        <Search size={19} aria-hidden="true" />
        <div role="status">
          <strong>{status}</strong>
          {search.blocked && (
            <p>Бесплатный тариф не подтверждён. Поиск остановлен.</p>
          )}
          {search.limited && (
            <p>Достигнут лимит. Новые запросы приостановлены.</p>
          )}
          {search.pending && (
            <p>Площадка ещё готовит ответ. Повторите поиск позже.</p>
          )}
          {search.spent + photos.spent > 0 && (
            <p>
              Использовано единиц лимита: {search.spent + photos.spent}
              {photos.spent > 0 && `, из них на фото: ${photos.spent}`}
            </p>
          )}
          {photos.stopped && (
            <p>
              Загрузка дополнительных фото остановлена. Проверьте вход и
              бесплатный лимит.
            </p>
          )}
          {photos.more && (
            <p>
              <button type="button" onClick={photos.extend}>
                Загрузить ещё до 6 фото из бесплатного лимита
              </button>
            </p>
          )}
          {failed.length > 0 && (
            <p>
              Нет ответа: {failed.join(", ")}.{" "}
              {!search.expired && !search.blocked && !search.limited && (
                <button onClick={retry}>Повторить поиск</button>
              )}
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
      <ConnectionActions
        q={raw}
        selected={selected}
        connection={connection}
        photosEnabled={photos.enabled}
        togglePhotos={photos.toggle}
        start={search.start}
        canStart={search.canStart}
        expired={search.expired}
      />
      {raw && (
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
      )}
    </aside>
  );
}
