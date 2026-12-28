"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Search, X } from "lucide-react";
import type { Marketplace, Product } from "@/lib/types";
import type { SourcePage } from "@/lib/priceapi";
import { marketplaceSearch, markets } from "@/lib/market-links";
import { refreshPinned, withSavedImages } from "@/lib/store";
import { ConnectionActions, useAccess } from "./personal-access";
import { guestKey } from "@/lib/public-sections";
import { matchesQuery, remoteQuery } from "@/lib/search";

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
  publicSection: string,
) {
  const q = remoteQuery(query);
  const access = useAccess();
  const [armed, arm] = useState("");
  const [spent, account] = useState(0);
  const personal = !!access.sid && armed === access.sid;
  const active = (enabled || personal) && !!q;
  // Same-origin GET, only a category key or a WB article. Never a token or a user query.
  const key = active ? "" : guestKey(q, selected, local, publicSection);
  const [guest, setGuest] = useState<{ key: string; items: Product[] }>({
    key: "",
    items: [],
  });
  useEffect(() => {
    if (!key || guest.key === key) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 7000);
    let keep = true;
    async function collect() {
      let items: Product[] = [];
      try {
        const res = await fetch(`/api/guest/${key}`, {
          credentials: "omit",
          signal: controller.signal,
          referrerPolicy: "no-referrer",
        });
        if (res.ok) {
          const data: Product[] = await res.json();
          items = data.filter(
            (p) =>
              p.images.length > 0 &&
              (key.startsWith("wb-")
                ? key === `wb-${p.sourceId}`
                : matchesQuery({ ...p, online: false }, query)),
          );
        }
      } catch {
        /* Keep the local results and the direct marketplace links. */
      } finally {
        window.clearTimeout(timeout);
        if (keep) setGuest({ key, items });
      }
    }
    void collect();
    return () => {
      keep = false;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [key, guest.key, query]);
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
  const loading =
    (!!key && guest.key !== key) ||
    (active && current.some((r) => !r || r.state === "loading"));
  const more = selected.filter((m) => results[m]?.more);
  const failed = active
    ? selected.filter((m) => {
        const r = results[m];
        return r && !["loading", "ok", "partial"].includes(r.state);
      })
    : [];
  const online = active
    ? markets.flatMap((m) => results[m]?.items || [])
    : key && guest.key === key
      ? guest.items
      : [];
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
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    // A link from outside the catalog can request the settings once. A reload
    // or a successful sign-in must never replace the results with an overlay.
    const url = new URL(location.href);
    const failed = ["failed", "cancelled", "invalid"].includes(connection);
    if (url.hash !== "#connect" && !failed) return;
    dialog.current?.showModal();
    if (failed) url.searchParams.delete("connection");
    if (url.hash === "#connect") url.hash = "";
    history.replaceState(
      history.state,
      "",
      url.pathname + url.search + url.hash,
    );
  }, [connection]);
  const { active, failed, loading, partial, retry } = search;
  const unavailable = failed.length === selected.length;
  const status = !active
    ? "В сохранённой подборке совпадений нет"
    : loading
      ? "Ищем на выбранных площадках…"
      : unavailable
        ? "Не удалось получить ответы площадок"
        : failed.length
          ? "Ответили не все площадки"
          : partial
            ? "Часть предложений не удалось проверить"
            : "Поиск по площадкам завершён";
  const shortcuts = raw && selected.length > 0 && (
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
  );
  const showEmpty = !!raw && empty && selected.length > 0 && !loading;
  return (
    <>
      <dialog
        ref={dialog}
        id="connect"
        className="search-dialog"
        aria-labelledby="search-settings-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        <div className="search-dialog-body">
          <div className="search-dialog-head">
            <h2 id="search-settings-title">Настройки поиска</h2>
            <button
              type="button"
              aria-label="Закрыть настройки поиска"
              onClick={() => dialog.current?.close()}
            >
              <X size={21} />
            </button>
          </div>
          <ConnectionActions
            q={raw}
            selected={selected}
            connection={connection}
            photosEnabled={photos.enabled}
            togglePhotos={photos.toggle}
            expired={search.expired}
          />
          {!showEmpty && shortcuts && (
            <div className="other-markets">
              <h3>Открыть поиск на сайте площадки</h3>
              {shortcuts}
            </div>
          )}
        </div>
      </dialog>
      {selected.length > 0 && (active || showEmpty) && (
        <aside
          className={"source-hub" + (showEmpty ? " prominent" : "")}
          aria-label="Поиск на площадках"
        >
          <div className="source-info">
            <Search size={17} aria-hidden="true" />
            <div role="status">
              <strong>{status}</strong>
              {search.expired && (
                <p>
                  Сеанс завершён.{" "}
                  <button
                    type="button"
                    onClick={() => dialog.current?.showModal()}
                  >
                    Войти снова
                  </button>
                </p>
              )}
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
            </div>
          </div>
          {showEmpty && shortcuts}
        </aside>
      )}
    </>
  );
}
