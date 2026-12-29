"use client";
import { useEffect, useRef, useState } from "react";
import { isPhoto } from "@/lib/market-links";
import { refreshPinned } from "@/lib/store";
import type { SourcePage } from "@/lib/priceapi";
import type { Product } from "@/lib/types";

const batch = 6;
// One budget for the entire submitted query, not for each marketplace or scroll.
function queue() {
  return {
    seen: new Set<string>(),
    running: new Map<string, AbortController>(),
    blocked: false,
  };
}
export function useResultPhotos(
  list: Product[],
  session: string,
  tickets: Record<string, string>,
  blocked: boolean,
) {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    try {
      setEnabled(sessionStorage.getItem("tovarscan:extra-photos") !== "off");
    } catch {
      setEnabled(false);
    }
  }, []);
  const toggle = (value: boolean) => {
    setEnabled(value);
    try {
      sessionStorage.setItem("tovarscan:extra-photos", value ? "on" : "off");
    } catch {
      /* The preference remains in this view only. */
    }
  };
  const [ceiling, setCeiling] = useState(batch);
  const [spent, count] = useState(0);
  const [resolved, setImages] = useState<Record<string, string[]>>({});
  const [stopped, stop] = useState(false);
  const tasks = useRef(queue());
  useEffect(() => {
    const q = queue();
    tasks.current = q;
    setImages({});
    setCeiling(batch);
    count(0);
    stop(false);
    return () => {
      q.blocked = true;
      for (const controller of q.running.values()) controller.abort();
    };
  }, [session]);
  const active = !!session && enabled && !blocked && !stopped;
  const waiting = list.filter(
    (p) => p.online && !p.images.length && tickets[p.id] && !resolved[p.id],
  );
  const more =
    active &&
    tasks.current.seen.size >= ceiling &&
    waiting.some((p) => !tasks.current.seen.has(p.id));
  useEffect(() => {
    if (!active || !waiting.length) return;
    const q = tasks.current;
    let current = true;
    async function load(p: Product) {
      if (
        !current ||
        q.blocked ||
        document.hidden ||
        q.running.size >= 3 ||
        q.seen.size >= ceiling ||
        q.seen.has(p.id)
      )
        return;
      const controller = new AbortController();
      q.seen.add(p.id);
      q.running.set(p.id, controller);
      let images: string[] = [];
      try {
        const response = await fetch("/api/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ session, photo: tickets[p.id] }),
          signal: controller.signal,
        });
        if (!response.ok) return;
        const result: SourcePage = await response.json();
        if (controller.signal.aborted || tasks.current !== q) return;
        if (result.cost) count((n) => n + result.cost!);
        if (["limit", "plan", "auth", "unverified", "busy"].includes(result.state)) {
          q.blocked = true;
          stop(true);
          return;
        }
        if (result.photo?.id !== p.id || !Array.isArray(result.photo.images))
          return;
        images = result.photo.images
          .filter((v) => isPhoto(p.marketplace, p.sourceId!, v))
          .slice(0, 6);
        if (images.length) refreshPinned([{ ...p, images }]);
      } catch {
        /* A missing image must never remove a valid offer or trigger a retry. */
      } finally {
        q.running.delete(p.id);
        if (!controller.signal.aborted && tasks.current === q)
          setImages((prev) => ({ ...prev, [p.id]: images }));
      }
    }
    // Start the first row without waiting for layout. Preload the rest near the viewport.
    const first = list.slice(0, 4);
    const byId = new Map(waiting.map((p) => [p.id, p]));
    const start = () => {
      for (const p of first) if (byId.has(p.id)) void load(p);
    };
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const p = byId.get((e.target as HTMLElement).dataset.offer!);
          if (e.isIntersecting && p) void load(p);
        }
      },
      { rootMargin: "250px 0px" },
    );
    const watch = () => {
      observer.disconnect();
      start();
      if (!document.hidden && q.seen.size < ceiling)
        document.querySelectorAll<HTMLElement>("[data-offer]").forEach((el) => {
          if (byId.has(el.dataset.offer!)) observer.observe(el);
        });
    };
    watch();
    document.addEventListener("visibilitychange", watch);
    return () => {
      current = false;
      observer.disconnect();
      document.removeEventListener("visibilitychange", watch);
    };
  }, [active, ceiling, list, session, tickets, waiting]);
  const pending = new Set(
    waiting
      .filter(
        (p) =>
          tasks.current.running.has(p.id) ||
          (active && tasks.current.seen.size < ceiling),
      )
      .map((p) => p.id),
  );
  const items = list.map((p) =>
    !p.images.length && resolved[p.id]?.length
      ? { ...p, images: resolved[p.id] }
      : p,
  );
  return {
    items,
    pending,
    enabled,
    toggle,
    spent,
    more,
    stopped,
    extend: () => setCeiling((n) => n + batch),
  };
}
