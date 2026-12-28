"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { isGuestLink, guestSource } from "@/lib/guest-link";
import { decodeOnline } from "@/lib/stored-offer";
import { keepOffers } from "@/lib/store";
import { Button } from "./ui/button";

const subscribe = () => () => {};
// Wait for the browser's saved offers before requesting a missing public card.
// A personal result without a public key never starts a search on another device.
export function RestoreGuest({ id }: { id: string }) {
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const key = useSearchParams().get("guest");
  const [failed, setFailed] = useState(false);
  const card =
    ready && /^#card=[-a-zA-Z0-9._]{100,8000}$/.test(location.hash)
      ? location.hash.slice(6)
      : "";
  const valid = isGuestLink(id, key) || !!card;
  useEffect(() => {
    if (!ready || failed || !valid) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    let mounted = true;
    async function restore() {
      try {
        const res = await fetch(
          card ? "/api/public-card" : `/api/guest/${key}`,
          {
            ...(card
              ? {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ id, card }),
                }
              : {}),
            credentials: "omit",
            referrerPolicy: "no-referrer",
            signal: controller.signal,
            redirect: "error",
          },
        );
        if (!res.ok) throw Error();
        const data: unknown = await res.json();
        const row = Array.isArray(data) && data.find((o) => o?.id === id);
        const product = row && decodeOnline(JSON.stringify(row));
        if (
          !product ||
          (card ? product.publicCard !== card : guestSource(product) !== key)
        )
          throw Error();
        if (mounted) keepOffers([product]);
      } catch {
        if (mounted) setFailed(true);
      } finally {
        clearTimeout(timer);
      }
    }
    void restore();
    return () => {
      mounted = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [id, key, card, valid, ready, failed]);
  if (!ready || (valid && !failed))
    return (
      <div className="empty-state" role="status">
        Загружаем карточку товара…
      </div>
    );
  return (
    <div className="empty-state">
      <h1>
        {valid
          ? "Не удалось загрузить это предложение"
          : "Предложение не сохранено в этом браузере"}
      </h1>
      {valid && (
        <>
          <p>Срок действия ссылки истёк или площадка не ответила.</p>
          <Button variant="outline" onClick={() => setFailed(false)}>
            Повторить
          </Button>
        </>
      )}
      <Link href="/catalog">Вернуться в каталог</Link>
    </div>
  );
}
