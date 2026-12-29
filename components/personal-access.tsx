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
  expired: boolean;
  ready: boolean;
  supported: boolean;
  auto: boolean;
  setAuto: (v: boolean) => void;
  submit: (q: string, markets: Marketplace[]) => void;
  take: (q: string, markets: Marketplace[]) => boolean;
}>({
  sid: "",
  expired: false,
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
  const [{ sid, expired, ready, supported }, set] = useState({
    sid: "",
    expired: false,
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
        set({
          sid,
          expired: !sid && value.expired === true,
          ready: true,
          supported: value.supported === true,
        });
      } catch {
        if (!next.signal.aborted)
          set({ sid: "", expired: false, ready: true, supported: false });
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
      value={{ sid, expired, ready, supported, auto, setAuto, submit, take }}
    >
      {children}
    </Access.Provider>
  );
}
type AccountQuery = { q: string; selected: Marketplace[] };
// The only registered callback is on the primary domain. Never send a
// session or a bearer token between deployments, only the clean search.
export function connectUrl(q: string, selected: Marketplace[]) {
  const url = new URL("/catalog", "https://tovarscan.vercel.app");
  if (q) url.searchParams.set("q", q);
  if (selected.length) url.searchParams.set("sources", selected.join(","));
  url.hash = "connect";
  return url.href;
}
export function AccountForm({
  q,
  selected,
  connected = false,
}: AccountQuery & { connected?: boolean }) {
  return (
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
  );
}
// Only an open account dialog reads the free balance. This endpoint cannot
// search, fetch product details, or opt a user in to future requests.
function Balance({ sid }: { sid: string }) {
  const label = useRef<HTMLParagraphElement>(null);
  const [message, show] = useState("");
  useEffect(() => {
    const dialog = label.current?.closest("dialog");
    if (!dialog) return;
    let active: AbortController | undefined;
    const unknown = "PriceAPI не подтвердил остаток. Это не означает, что лимит исчерпан.";
    async function read() {
      active?.abort();
      if (!dialog?.open) { show(""); return; }
      const current = new AbortController();
      active = current;
      show("Проверяем бесплатный лимит…");
      try {
        const response = await fetch("/api/priceapi/balance", {
          method: "POST", cache: "no-store", credentials: "same-origin",
          headers: { "X-TovarScan-Session": sid },
          signal: AbortSignal.any([current.signal, AbortSignal.timeout(20000)]),
        });
        const { state, remaining } = await response.json();
        if (current.signal.aborted) return;
        if (response.ok && (state === "ok" || state === "limit") &&
            Number.isSafeInteger(remaining) && remaining >= 0) {
          show(`Остаток бесплатного лимита: ${remaining} ед.`);
        } else if (state === "auth") show("Сеанс PriceAPI истёк. Войдите снова.");
        else if (state === "plan") show("Активный бесплатный тариф не подтверждён.");
        else if (state === "busy") show("Слишком много запросов. Проверьте остаток через минуту.");
        else if (state === "timeout") show("PriceAPI не успел ответить. Остаток неизвестен.");
        else show(unknown);
      } catch {
        if (!current.signal.aborted) show(unknown);
      }
    }
    const observer = new MutationObserver(() => void read());
    observer.observe(dialog, { attributes: true, attributeFilter: ["open"] });
    if (dialog.open) void read();
    return () => { observer.disconnect(); active?.abort(); };
  }, [sid]);
  return <p ref={label} role="status" className="access-copy">{message}</p>;
}
export function ConnectionActions({
  q,
  selected,
  connection,
  photosEnabled,
  togglePhotos,
  expired,
}: {
  q: string;
  selected: Marketplace[];
  connection: string;
  photosEnabled: boolean;
  togglePhotos: (enabled: boolean) => void;
  expired: boolean;
}) {
  const { sid, ready, supported, auto, setAuto, expired: stale } = useAccess();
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
        href={connectUrl(q, selected)}
        rel="noreferrer"
      >
        Открыть поиск на основном сайте
      </a>
    );
  const connected = !!sid && !expired;
  const warning =
    expired || stale
      ? "Сеанс завершён. Чтобы снова искать через PriceAPI, войдите в свой аккаунт. Повторная регистрация не нужна."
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
      {!connected && (
        <p className="access-copy">
          {q && <>Запрос «{q}» и выбранные площадки сохранятся. </>}
          Войдите в PriceAPI или зарегистрируйтесь, подтвердите почту и вернитесь сюда для входа.
          После входа нажмите «Искать через PriceAPI». Учитывается только ваш бесплатный лимит.
        </p>
      )}
      {connected && <Balance sid={sid} key={sid} />}
      <div className="access-row">
        <AccountForm q={q} selected={selected} connected={connected} />
        {!connected && !expired && !stale && (
          <a
            href="https://priceapi.ru/register"
            rel="noopener noreferrer"
            target="_blank"
            className="access-text"
          >
            Регистрация
          </a>
        )}
        {connected && (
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
          Использовать бесплатный лимит при каждой отправке нового запроса в этой вкладке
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
          : "Обычный поиск работает без входа. Если тариф платный, неизвестен или лимит закончился, дополнительные запросы не отправляются."}
      </p>
    </div>
  );
}
