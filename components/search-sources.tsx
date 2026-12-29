"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Search, X } from "lucide-react";
import type { Marketplace, Product } from "@/lib/types";
import type { SourcePage } from "@/lib/priceapi";
import { marketplaceSearch } from "@/lib/market-links";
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
  const live = !!q && !active;
  const mode = personal ? access.sid : enabled ? "test" : "public";
  const [revision, refresh] = useState(0);
  const [loadedMode, setMode] = useState(mode);
  const [results, update] = useState<Sources>({});
  const [tickets, setTickets] = useState<Record<string, string>>({});
  const running = useRef(new Map<Marketplace, AbortController>());
  useEffect(() => {
    setMode(mode);
    update({});
    account(0);
    setTickets({});
    return () => {
      for (const r of running.current.values()) r.abort();
      running.current.clear();
    };
  }, [mode, q, revision]);
  useEffect(() => {
    const repeat = () => {
      if (live) refresh((v) => v + 1);
    };
    window.addEventListener("tovarscan:repeat", repeat);
    return () => window.removeEventListener("tovarscan:repeat", repeat);
  }, [live]);
  useEffect(() => {
    if (q && access.sid && access.take(query, selected)) arm(access.sid);
  }, [query, selected, access, q]);
  async function load(m: Marketplace, page: number) {
    if (!q || running.current.has(m) || loadedMode !== mode) return;
    const abort = new AbortController();
    running.current.set(m, abort);
    const items = page > 1 ? results[m]?.items || [] : [];
    const resume = live && page > 1 ? results[m]?.resume : undefined;
    const deadline = AbortSignal.timeout(live ? 24000 : 30000);
    update((old) => ({
      ...old,
      [m]: { state: "loading", page, items, more: false, resume, scope: page > 1 ? old[m]?.scope : undefined },
    }));
    let response: SourcePage;
    try {
      const res = await fetch(live ? "/api/live" : "/api/search", {
        cache: "no-store",
        credentials: live ? "omit" : "same-origin",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          marketplace: m,
          query: q,
          page,
          ...(resume ? { resume } : {}),
          ...(personal ? { session: access.sid } : {}),
        }),
        signal: AbortSignal.any([abort.signal, deadline]),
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
      [m]: {
        ...response, page, items: [...next.values()],
        resume: response.resume ?? resume,
        scope: response.scope ?? (page > 1 ? old[m]?.scope : undefined),
      },
    }));
  }
  useEffect(() => {
    if (!q || mode !== loadedMode) return;
    for (const [m, controller] of running.current)
      if (!selected.includes(m) && live) {
        controller.abort();
        running.current.delete(m);
        update((old) => {
          const next = { ...old };
          delete next[m];
          return next;
        });
      }
    for (const m of selected) if (!results[m]) void load(m, 1);
  }, [selected, q, mode, loadedMode, results, live]);
  const current = selected.map((m) =>
    loadedMode === mode ? results[m] : undefined,
  );
  const waiting = q
    ? current.filter((r) => !r || r.state === "loading").length
    : 0;
  const loading = waiting > 0;
  const more = selected.filter((m) => results[m]?.more);
  const failed = q
    ? selected.filter((m, i) => {
        const r = current[i];
        return r && !["loading", "ok", "partial"].includes(r.state);
      })
    : [];
  const states = current.map((v) => v?.state);
  const offers = q ? current.flatMap((r) => r?.items || []) : local;
  return {
    offers,
    categoryResults: live && current.some((r) => r?.scope === "category"),
    live,
    waiting,
    refresh: () => refresh((v) => v + 1),
    status: (m: Marketplace) => {
      const r = results[m];
      if (!r || r.state === "loading") return "…";
      return failed.includes(m) ? "нет ответа" : String(r.items.length);
    },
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
    loadMore: () => more.forEach((m) => {
      const result = results[m]!;
      void load(m, result.nextPage ?? result.page + 1);
    }),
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
  const status =
    !active && !search.live
      ? "В сохранённой подборке совпадений нет"
      : loading
        ? "Ищем на выбранных площадках…"
        : unavailable
          ? search.live
            ? "Поиск временно недоступен"
            : "Не удалось получить ответы площадок"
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
  const showEmpty =
    !!raw && empty && selected.length > 0 && (!loading || search.live);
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
              {search.live && showEmpty && (
                <p>Открыть этот запрос прямо на площадке:</p>
              )}
              {failed.length > 0 && (!search.live || !showEmpty) && (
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
          {search.live && showEmpty && !loading && failed.length > 0 && (
            <div className="live-retry">
              {!search.limited && (
                <button type="button" className="underline" onClick={retry}>
                  Повторить поиск
                </button>
              )}
              <a
                className="underline"
                href={
                  "/catalog?" +
                  new URLSearchParams({
                    q: raw,
                    sources: selected.join(","),
                    saved: "1",
                  })
                }
              >
                Отдельно: поискать в сохранённой подборке
              </a>
            </div>
          )}
        </aside>
      )}
    </>
  );
}
