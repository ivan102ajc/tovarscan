'use client';

import Link from "next/link";
import { Clock3, Search, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

export default function HistoryPage() {
  const [history, setHistory] = useState<string[]>([]);
  useEffect(() => { setHistory(JSON.parse(localStorage.getItem("tovarscan:history") || "[]")); }, []);
  const clear = () => { localStorage.removeItem("tovarscan:history"); setHistory([]); };
  return <div className="page-shell"><div className="container text-page"><div className="subpage-head"><div><div className="eyebrow">Не теряйте находки</div><h1>История поиска</h1></div>{history.length > 0 && <button className="button button-outline" onClick={clear}><Trash2 size={14} /> Очистить</button>}</div>{history.length ? <div className="history-list">{history.map((item, index) => <div className="history-row" key={`${item}-${index}`}><div><strong><Clock3 size={15} style={{ display: "inline", verticalAlign: "-3px", marginRight: 8 }} />{item}</strong><span style={{ display: "block", marginTop: 5 }}>Запрос из демо-каталога</span></div><Link className="button button-dark button-sm" href={`/catalog?q=${encodeURIComponent(item)}`}><Search size={13} /> Открыть</Link></div>)}</div> : <div className="empty-state" style={{ marginTop: 28 }}><div><Clock3 size={30} /><h2>История пока пуста</h2><p>Ваши последние поисковые запросы будут сохраняться здесь на этом устройстве.</p><Link className="button button-dark" href="/catalog?q=часы">Начать поиск</Link></div></div>}</div></div>;
}
