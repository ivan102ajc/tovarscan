"use client";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Marketplace } from "@/lib/types";

// A fresh navigation (including a link sent by someone else) must never spend a quota.
// This intent exists only during a search submitted in this tab, not in URL or storage.
type Intent = { q: string; sources: string; sid: string; at: number };
const Access = createContext<{
  sid: string;
  ready: boolean;
  supported: boolean;
  auto: boolean;
  setAuto: (v: boolean) => void;
  submit: (q: string, markets: Marketplace[]) => void;
  take: (q: string, markets: Marketplace[]) => boolean;
}>({
  sid: "",
  ready: false,
  supported: false,
  auto: false,
  setAuto: () => {},
  submit: () => {},
  take: () => false,
});
export const useAccess = () => useContext(Access);
const sourceKey = (markets: Marketplace[]) => [...markets].sort().join(",");
export function PersonalAccess({ children }: { children: ReactNode }) {
  const [{ sid, ready, supported }, set] = useState({
    sid: "",
    ready: false,
    supported: false,
  });
  const [auto, setAuto] = useState(false);
  const intent = useRef<Intent | null>(null);
  useEffect(() => {
    let active: AbortController | undefined;
    async function check() {
      active?.abort();
      const next = new AbortController();
      active = next;
      try {
        const response = await fetch("/api/priceapi", {
          cache: "no-store",
          signal: next.signal,
        });
        if (!response.ok) throw Error();
        const value = await response.json();
        if (next.signal.aborted) return;
        const sid = typeof value.sid === "string" ? value.sid : "";
        set({ sid, ready: true, supported: value.supported === true });
      } catch {
        if (!next.signal.aborted)
          set({ sid: "", ready: true, supported: false });
      }
    }
    void check();
    window.addEventListener("focus", check);
    window.addEventListener("pageshow", check);
    return () => {
      active?.abort();
      window.removeEventListener("focus", check);
      window.removeEventListener("pageshow", check);
    };
  }, []);
  useEffect(() => {
    intent.current = null;
    setAuto(false);
  }, [sid]);
  function submit(q: string, markets: Marketplace[]) {
    intent.current =
      auto && sid && q
        ? { q, sid, sources: sourceKey(markets), at: Date.now() }
        : null;
  }
  function take(q: string, markets: Marketplace[]) {
    const value = intent.current;
    if (
      !value ||
      value.q !== q ||
      value.sid !== sid ||
      value.sources !== sourceKey(markets)
    )
      return false;
    intent.current = null;
    return auto && Date.now() - value.at < 15000;
  }
  return (
    <Access.Provider
      value={{ sid, ready, supported, auto, setAuto, submit, take }}
    >
      {children}
    </Access.Provider>
  );
}
export function ConnectionActions({
  q,
  selected,
  connection,
  start,
  photosEnabled,
  togglePhotos,
  canStart,
  expired,
}: {
  q: string;
  selected: Marketplace[];
  connection: string;
  start: () => void;
  photosEnabled: boolean;
  togglePhotos: (enabled: boolean) => void;
  canStart: boolean;
  expired: boolean;
}) {
  const { sid, ready, supported, auto, setAuto } = useAccess();
  if (!ready)
    return (
      <p className="access-copy" role="status">
        Проверяем подключение…
      </p>
    );
  if (!supported)
    return (
      <a
        className="access-copy underline"
        href={
          "https://tovarscan.vercel.app/catalog?" +
          new URLSearchParams({ q, sources: selected.join(",") })
        }
      >
        Открыть поиск на основном сайте
      </a>
    );
  const connected = !!sid && !expired;
  const warning = expired
    ? "Доступ истёк. Войдите заново."
    : connection === "invalid"
      ? "Ссылка входа устарела. Начните вход заново."
      : connection === "cancelled"
        ? "Вход отменён."
        : connection === "failed"
          ? "Подключение не удалось. Попробуйте войти снова."
          : !sid && connection === "ready"
            ? "Сеанс не найден. Проверьте, разрешены ли cookie."
            : "";
  return (
    <div className="access-area">
      {warning && (
        <p role="alert" className="access-warning">
          {warning}
        </p>
      )}
      <div className="access-row">
        {connected && canStart && (
          <button type="button" className="button button-dark" onClick={start}>
            Искать на площадках
          </button>
        )}
        <form action="/api/priceapi" method="post">
          <input type="hidden" name="q" value={q} />
          <input type="hidden" name="sources" value={selected.join(",")} />
          <input
            type="hidden"
            name="action"
            value={connected ? "logout" : "login"}
          />
          <button
            className={connected ? "access-text" : "button button-dark"}
            type="submit"
          >
            {connected ? "Выйти из PriceAPI" : "Войти через PriceAPI"}
          </button>
        </form>
        {!connected ? (
          <a
            href="https://priceapi.ru/register"
            rel="noopener noreferrer"
            target="_blank"
            className="access-text"
          >
            Регистрация
          </a>
        ) : (
          <a
            href="https://priceapi.ru/cabinet"
            target="_blank"
            rel="noopener noreferrer"
            className="access-text"
          >
            Проверить лимит
          </a>
        )}
      </div>
      {connected && (
        <label className="access-check">
          <input
            type="checkbox"
            checked={auto}
            onChange={(e) => setAuto(e.target.checked)}
          />
          Искать сразу при отправке запроса в этой вкладке
        </label>
      )}
      {connected && (
        <label className="access-check">
          <input
            type="checkbox"
            checked={photosEnabled}
            onChange={(e) => togglePhotos(e.target.checked)}
          />
          Если фото нет в выдаче, загрузить его с площадки (до 6 единиц
          бесплатного лимита на поиск)
        </label>
      )}
      <p className="access-copy">
        {connected
          ? "Используется бесплатный лимит PriceAPI. Каждая площадка, повтор и новая страница расходуют его отдельно."
          : "Вход нужен для поиска за пределами подборки. Используется только бесплатный лимит вашего аккаунта."}
      </p>
    </div>
  );
}
