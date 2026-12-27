"use client";
import Link from "next/link";
import { History, ArrowUpRight } from "lucide-react";
import { useList, remember, save } from "@/lib/store";
import { catalogPath } from "@/lib/mock-data";
export default function HistoryPage() {
  const history = useList("history");
  return (
    <div className="container page-shell text-page">
      <div className="subpage-head">
        <h1>История поиска</h1>
        {history.length > 0 && (
          <button
            className="button button-outline"
            onClick={() => save("history", [])}
          >
            Очистить
          </button>
        )}
      </div>
      {history.length ? (
        history.map((s) => (
          <Link
            className="history-row"
            key={s}
            onClick={() => remember(s)}
            href={catalogPath(s)}
          >
            <History size={19} />
            <strong>{s}</strong>
            <ArrowUpRight size={18} />
          </Link>
        ))
      ) : (
        <div className="empty-state">
          <h2>История пока пуста</h2>
          <p>Здесь появятся последние запросы на этом устройстве.</p>
          <Link className="button button-dark" href="/catalog">
            Перейти в каталог
          </Link>
        </div>
      )}
    </div>
  );
}
