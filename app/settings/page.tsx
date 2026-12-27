'use client';

import { Bell, ChevronRight, Mail, ShieldCheck, Smartphone } from "lucide-react";
import { useState } from "react";

const initial = [
  { title: "Снижение цены", description: "Получать уведомления, когда сохранённый товар подешевеет.", icon: Bell, on: true },
  { title: "Новые предложения", description: "Показывать заметные новинки по вашим поисковым запросам.", icon: SparkIcon, on: false },
  { title: "Email-дайджест", description: "Короткая подборка выгодных предложений раз в неделю.", icon: Mail, on: false },
];
function SparkIcon(props: { size?: number }) { return <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: props.size || 16, height: props.size || 16, borderRadius: 5, background: "var(--lime)", fontSize: 10 }}>✦</span>; }

export default function SettingsPage() {
  const [items, setItems] = useState(initial);
  const [location, setLocation] = useState(true);
  return <div className="page-shell"><div className="container text-page"><div className="subpage-head"><div><div className="eyebrow">Держите руку на пульсе</div><h1>Настройки</h1></div></div><div className="preference-list">{items.map((item, index) => { const Icon = item.icon; return <div className="preference-row" key={item.title}><div><h3><Icon size={16} style={{ display: "inline", verticalAlign: "-3px", marginRight: 8 }} />{item.title}</h3><p>{item.description}</p></div><button className={`switch ${item.on ? "on" : ""}`} onClick={() => setItems((current) => current.map((entry, entryIndex) => entryIndex === index ? { ...entry, on: !entry.on } : entry))} aria-label={`Переключить ${item.title}`} /></div>; })}<div className="preference-row"><div><h3><Smartphone size={16} style={{ display: "inline", verticalAlign: "-3px", marginRight: 8 }} />Регион доставки</h3><p>Москва и область · сроки в карточках ориентировочные</p></div><ChevronRight size={18} color="#999" /></div><div className="preference-row"><div><h3><ShieldCheck size={16} style={{ display: "inline", verticalAlign: "-3px", marginRight: 8 }} />Приватность</h3><p>История и избранное хранятся только в браузере в демонстрационной версии.</p></div><button className={`switch ${location ? "on" : ""}`} onClick={() => setLocation((value) => !value)} aria-label="Переключить настройки приватности" /></div></div></div></div>;
}
