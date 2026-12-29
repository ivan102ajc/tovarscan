"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Search, X } from "lucide-react";
import type { Marketplace, Product } from "@/lib/types";
import type { SourcePage } from "@/lib/priceapi";
import { marketplaceSearch } from "@/lib/market-links";
import { refreshPinned, withSavedImages } from "@/lib/store";
import { ConnectionActions, useAccess } from "./personal-access";
import { remoteQuery } from "@/lib/search";

// Catalog is keyed by its URL. Guest and personal pages have separate cursors.
type Loaded = Omit<SourcePage, "state"> & {
  state: SourcePage["state"] | "loading" | "queued";
  page: number;
};
type Sources = Partial<Record<Marketplace, Loaded>>;
const blockedStates = ["auth", "plan", "limit"];
const personalConcurrency = 2;
function useFeed(q: string, selected: Marketplace[], mode: string, revision: number) {
  const [spent, account] = useState(0);
  const live = mode === "public";
  const personal = !live && mode !== "test";
  const [loadedMode, setMode] = useState(mode);
  const [results, update] = useState<Sources>({});
  const [tickets, setTickets] = useState<Record<string, string>>({});
  const running = useRef(new Map<Marketplace, AbortController>());
  const [halt, setHalt] = useState<SourcePage["state"]>();
  const pausedNow = useRef(false);
  useEffect(() => {
    setMode(mode);
    pausedNow.current = false;
    setHalt(undefined);
    update({});
    account(0);
    setTickets({});
    return () => {
      for (const r of running.current.values()) r.abort();
      running.current.clear();
    };
  }, [mode, q, revision]);
  async function load(m: Marketplace, page: number) {
    if (!q || running.current.has(m) || loadedMode !== mode) return;
    const abort = new AbortController();
    running.current.set(m, abort);
    const items = page > 1 ? results[m]?.items || [] : [];
    const resume = live && page > 1 ? results[m]?.resume : undefined;
    const deadline = AbortSignal.timeout(live ? 24000 : 83000);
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
          ...(personal ? { session: mode } : {}),
        }),
        signal: AbortSignal.any([abort.signal, deadline]),
      });
      if (!res.ok) throw Error();
      response = await res.json();
      if (!Array.isArray(response.items) || response.items.some((p) =>
        !p || p.marketplace !== m || !p.id || !p.title || !Array.isArray(p.images)
      )) throw Error();
    } catch {
      response = { state: deadline.aborted ? "timeout" : "error", items: [], more: false };
    }
    if (abort.signal.aborted) return;
    running.current.delete(m);
    if (personal && [...blockedStates, "busy", "unverified"].includes(response.state)) {
      // Stop dispatch immediately, even before React commits the response.
      pausedNow.current = true;
      setHalt((prev) => prev && blockedStates.includes(prev) ? prev : response.state);
    }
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
    if (halt || pausedNow.current) return;
    for (const m of selected) {
      if (personal && running.current.size >= personalConcurrency) break;
      const row = results[m];
      if (!row || row.state === "queued") void load(m, row?.page ?? 1);
    }
  }, [selected, q, mode, loadedMode, results, live, personal, halt]);
  const current = selected.map((m) =>
    loadedMode === mode ? results[m] : undefined,
  );
  const deferred = (r?: Loaded) => !r || r.state === "queued";
  const paused = halt ? selected.filter((_, i) => deferred(current[i])) : [];
  const waiting = q
    ? current.filter((r) => r?.state === "loading" || (!halt && deferred(r))).length
    : 0;
  const more = selected.filter((m) => results[m]?.more);
  const failed = q
    ? selected.filter((m, i) => {
        const r = current[i];
        return r && !["loading", "queued", "ok", "partial"].includes(r.state);
      })
    : [];
  function dispatch(list: Marketplace[], next: boolean) {
    const pageFor = (r: Loaded) => next ? r.nextPage ?? r.page + 1 : r.page;
    if (!personal) {
      for (const m of list) void load(m, pageFor(results[m]!));
      return;
    }
    if (waiting || (halt && (next || blockedStates.includes(halt)))) return;
    pausedNow.current = false;
    setHalt(undefined);
    update((old) => {
      const out = { ...old };
      for (const m of list) {
        const row = old[m];
        if (row && row.state !== "loading" && row.state !== "queued")
          out[m] = { ...row, state: "queued", more: false, page: pageFor(row) };
      }
      return out;
    });
  }
  return {
    current, waiting, failed, tickets, spent, more, paused, halt,
    page: (m: Marketplace) => current[selected.indexOf(m)],
    loadMore: () => dispatch(more, true),
    retry: () => dispatch(failed.filter((m) =>
      ["pending", "error", "busy", "timeout", "unverified"].includes(results[m]!.state) ||
        (live && results[m]!.state === "limit"),
    ), false),
  };
}
export function useMarketplaceSearch(
  query: string,
  selected: Marketplace[],
  enabled: boolean,
  local: Product[],
) {
  const q = remoteQuery(query);
  const access = useAccess();
  const [revision, refresh] = useState(0);
  const [grant, setGrant] = useState<{
    sid: string; markets: Marketplace[]; automatic: boolean;
  }>();
  const personal = !!access.sid && grant?.sid === access.sid && !!q &&
    (!grant.automatic || access.auto);
  const automatic = personal && !!grant?.automatic;
  const active = (enabled || personal) && !!q;
  const live = !!q && !active;
  const guest = useFeed(enabled ? "" : q, selected, "public", revision);
  // A one-off expansion fills gaps. An opted-in submission covers its entire
  // selection even if a public response arrives first. Filters never widen it.
  const targets = selected.filter((m) => {
    const r = guest.page(m);
    return !r?.items.length || r.scope === "category" || r.state === "partial";
  });
  const scope = enabled ? selected : selected.filter((m) => personal && grant?.markets.includes(m));
  const extra = useFeed(active ? q : "", scope, personal ? access.sid : "test", revision);
  const start = () => {
    if (access.sid && targets.length && !active && q)
      setGrant({ sid: access.sid, markets: targets, automatic: false });
  };
  useEffect(() => {
    if (grant && !personal) setGrant(undefined);
    if (!active && q && access.sid && access.take(query, selected))
      setGrant({ sid: access.sid, markets: selected, automatic: true });
  }, [query, selected, access, q, active, personal, grant]);
  useEffect(() => {
    const repeat = () => {
      if (enabled || !q) return;
      setGrant(access.sid && access.take(query, selected)
        ? { sid: access.sid, markets: selected, automatic: true } : undefined);
      refresh((n) => n + 1);
    };
    window.addEventListener("tovarscan:repeat", repeat);
    return () => window.removeEventListener("tovarscan:repeat", repeat);
  }, [access, query, selected, enabled, q]);
  const states = [extra.halt, ...extra.current.map((r) => r?.state)];
  const waiting = guest.waiting + extra.waiting;
  const current = selected.map((m) => {
    const primary = automatic ? extra.page(m) : guest.page(m);
    const addition = automatic ? guest.page(m) : extra.page(m);
    // Keep distinct offers, including the same model from different sellers.
    // Only repeated IDs within the same marketplace represent the same offer.
    const items = new Map((primary?.items ?? []).map((p) => [p.id, p]));
    for (const p of addition?.items ?? []) if (!items.has(p.id)) items.set(p.id, p);
    return [...items.values()];
  });
  const failed = selected.filter((m) => scope.includes(m)
    ? extra.failed.includes(m) && !guest.page(m)?.items.length
    : guest.failed.includes(m));
  return {
    offers: q ? current.flat() : local,
    categoryResults: guest.current.some((r) => r?.scope === "category"),
    live, waiting, active, automatic, failed, targets,
    loading: waiting > 0,
    refresh: () => refresh((v) => v + 1),
    status: (m: Marketplace) => {
      const r = scope.includes(m) ? extra.page(m) : guest.page(m);
      if (extra.paused.includes(m)) return String(current[selected.indexOf(m)].length || "пауза");
      if (!r || r.state === "loading" || r.state === "queued") return "…";
      return failed.includes(m) ? "нет ответа" : String(current[selected.indexOf(m)].length);
    },
    tickets: extra.tickets,
    photoSession: personal ? access.sid : "",
    spent: extra.spent,
    canStart: live && targets.length > 0,
    start,
    expired: states.includes("auth"),
    blocked: states.includes("plan"),
    limited: states.includes("limit"),
    busy: states.includes("busy") || (!active && guest.current.some((r) => r?.state === "limit" || r?.reason === "busy")),
    unverified: states.includes("unverified"),
    timedOut: states.includes("timeout"),
    pending: states.includes("pending"),
    partial: states.includes("partial"),
    providerFailed: extra.failed,
    providerWaiting: extra.waiting,
    paused: extra.paused,
    scope,
    more: guest.more,
    loadMore: guest.loadMore,
    extraMore: extra.more,
    loadExtra: extra.loadMore,
    retry: active ? extra.retry : guest.retry,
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
  const { active, loading, partial, retry } = search;
  const access = useAccess();
  const failed = active ? search.providerFailed : search.failed;
  const unavailable = failed.length === selected.length && empty;
  const status =
    !active && !search.live
      ? "В сохранённой подборке совпадений нет"
      : loading
        ? "Ищем на выбранных площадках…"
        : unavailable
          ? search.live
            ? "Поиск временно недоступен"
            : "Не удалось получить ответы площадок"
          : failed.length || search.paused.length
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
          {access.sid && search.canStart && (
            <button
              className="button button-dark"
              type="button"
              onClick={() => {
                dialog.current?.close();
                search.start();
              }}
            >
              Дополнить выдачу через PriceAPI
            </button>
          )}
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
              {search.photoSession && search.scope.length > 0 && (
                <p>{search.automatic ? "Поиск через PriceAPI" : "Дополнительно через PriceAPI"}: {search.scope.join(", ")}</p>
              )}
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
                <p>Бесплатный тариф не подтверждён. Поиск через PriceAPI остановлен.</p>
              )}
              {search.limited && (
                <p>PriceAPI сообщил, что бесплатный лимит исчерпан. Обычный поиск доступен.</p>
              )}
              {search.busy && !search.limited && (
                <p>Слишком много запросов. Через минуту можно повторить поиск по площадкам, которые не ответили.</p>
              )}
              {search.paused.length > 0 && (
                <p>В очереди приостановлено: {search.paused.length} — {search.paused.join(", ")}. Запросы ещё не отправлены.</p>
              )}
              {search.unverified && (
                <p>Не удалось проверить бесплатный остаток PriceAPI. Поиск по этим площадкам через PriceAPI не запущен.</p>
              )}
              {search.timedOut && (
                <p>PriceAPI не успел ответить. Автоматического повтора не будет.</p>
              )}
              {search.photoSession && (search.unverified || search.limited || search.busy || search.timedOut) && (
                <p><button type="button" onClick={() => dialog.current?.showModal()}>Проверить остаток</button></p>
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
              {(failed.length > 0 || search.paused.length > 0) && (!search.live || !showEmpty) && (
                <p>
                  {failed.length > 0 && <>{search.photoSession && "PriceAPI · "}Нет ответа: {failed.join(", ")}.{" "}</>}
                  {!search.providerWaiting && !search.expired && !search.blocked && !search.limited && (
                    <button type="button" onClick={retry}>
                      {search.photoSession ? "Повторить через PriceAPI · бесплатный лимит" : "Повторить поиск"}
                    </button>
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
