"use client";
import { useEffect, useRef, useState } from "react";
import { Camera, Mic, Search, X, ArrowUpLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  catalogPath,
  marketplaces,
  popularQueries,
  offers,
} from "@/lib/mock-data";
import { useAccess } from "./personal-access";
import { correctQuery } from "@/lib/search";
import { invalidEntry, searchEntry } from "@/lib/market-links";
import { remember } from "@/lib/store";
import { similarPhotos } from "@/lib/photo";
import type { Marketplace } from "@/lib/types";

const watches = [
  "часы мужские",
  "часы женские",
  "смарт-часы",
  "часы Casio",
  "часы до 5000 рублей",
];
const options = [
  ...new Set([
    ...watches,
    ...popularQueries,
    ...offers.flatMap((p) =>
      [p.title, p.characteristics.Бренд].filter(Boolean),
    ),
  ]),
];
type Speech = {
  lang: string;
  start: () => void;
  abort: () => void;
  onerror: () => void;
  onend: () => void;
  onresult: (e: {
    results: { [n: number]: { [n: number]: { transcript: string } } };
  }) => void;
};
type SpeechCtor = new () => Speech;
export function SearchBox({
  selected = marketplaces,
}: {
  selected?: Marketplace[];
}) {
  const [q, set] = useState(""),
    [open, show] = useState(false),
    [index, pick] = useState(-1),
    [status, tell] = useState(""),
    [listening, listen] = useState(false);
  const router = useRouter();
  const access = useAccess();
  // Wait for hydration and the login check before the first submission.
  // A native GET would include the entire pasted URL and miss tab consent.
  const interactive = access.ready;
  const file = useRef<HTMLInputElement>(null),
    speech = useRef<Speech | null>(null),
    input = useRef<HTMLInputElement>(null);
  useEffect(
    () => () => {
      speech.current?.abort();
    },
    [],
  );
  const hint = /:\/\/|@/.test(q) ? "" : correctQuery(q).toLowerCase();
  const found = hint
    ? options.filter((s) => s.toLowerCase().includes(hint))
    : q.trim() ? [] : popularQueries;
  const choices = [
    ...new Set([
      ...(hint && hint !== q.trim().toLowerCase() ? [hint] : []),
      ...found,
    ]),
  ].slice(0, 6);
  function go(text: string) {
    show(false);
    const entry = searchEntry(text, selected);
    if (!entry) {
      tell(invalidEntry);
      return;
    }
    const { query: value, sources, fromLink } = entry;
    set("");
    tell("");
    input.current?.blur();
    remember(value);
    access.submit(fromLink ? "" : value, sources);
    const path = catalogPath(value, sources);
    if (path === location.pathname + location.search)
      window.dispatchEvent(new Event("tovarscan:repeat"));
    else router.push(path);
  }
  function voice() {
    if (listening) {
      speech.current?.abort();
      return;
    }
    const w = window as Window & {
      SpeechRecognition?: SpeechCtor;
      webkitSpeechRecognition?: SpeechCtor;
    };
    const API = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!API) {
      tell(
        "В этом браузере нет распознавания речи. Можно использовать диктовку на клавиатуре.",
      );
      return;
    }
    try {
      const s = new API();
      speech.current = s;
      s.lang = "ru-RU";
      listen(true);
      tell("Слушаю…");
      s.onresult = (e) => go(e.results[0][0].transcript);
      s.onerror = () =>
        tell("Не удалось распознать речь. Проверьте доступ к микрофону.");
      s.onend = () => {
        listen(false);
        tell((x) => (x === "Слушаю…" ? "" : x));
      };
      s.start();
    } catch {
      listen(false);
      tell("Микрофон недоступен.");
    }
  }
  return (
    <div
      className="search-area"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) show(false);
      }}
    >
      <form
        className="header-search"
        action="/catalog"
        method="get"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          go(
            open && choices[index]
              ? choices[index]
              : (input.current?.value ?? q),
          );
        }}
      >
        {selected.length !== marketplaces.length && (
          <input type="hidden" name="sources" value={selected.join(",")} />
        )}
        <Search className="looking" size={21} />
        <input
          ref={input}
          name="q"
          disabled={!interactive}
          role="combobox"
          aria-controls="options"
          aria-expanded={open && !!choices.length}
          aria-activedescendant={index >= 0 ? "opt" + index : undefined}
          value={q}
          aria-label="Поиск товаров"
          placeholder={interactive ? "Товар, артикул, ссылка на поиск или товар WB" : "Загрузка поиска…"}
          autoComplete="off"
          maxLength={2000}
          onFocus={() => {
            show(true);
            pick(-1);
          }}
          onChange={(e) => {
            if (status === invalidEntry) tell("");
            set(e.target.value);
            show(true);
            pick(-1);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              show(false);
              pick(-1);
            }
            if (["ArrowUp", "ArrowDown"].includes(e.key) && choices.length) {
              e.preventDefault();
              show(true);
              pick(
                (index + (e.key === "ArrowDown" ? 1 : -1) + choices.length) %
                  choices.length,
              );
            }
          }}
        />
        {q && (
          <button
            type="button"
            aria-label="Очистить запрос"
            onClick={() => {
              set("");
              pick(-1);
              input.current?.focus();
            }}
          >
            <X size={18} />
          </button>
        )}
        <input
          type="file"
          hidden
          ref={file}
          accept="image/*"
          aria-label="Выбрать фотографию"
          onChange={async (e) => {
            const img = e.target.files?.[0];
            e.target.value = "";
            if (!img) return;
            show(false);
            tell("Сравниваем цвета и форму…");
            try {
              const ids = await similarPhotos(img);
              tell("");
              router.push(catalogPath("", selected) + "&photo=" + ids);
            } catch {
              tell(
                "Выберите другое фото в формате JPG, PNG или WebP до 12 МБ.",
              );
            }
          }}
        />
        <button
          type="button"
          aria-label="Поиск по фото"
          title="Поиск по фото"
          onClick={() => file.current?.click()}
        >
          <Camera size={21} />
        </button>
        <button
          type="button"
          aria-label="Голосовой поиск"
          disabled={!interactive}
          title="Голосовой поиск"
          aria-pressed={listening}
          onClick={voice}
        >
          <Mic size={21} />
        </button>
        <button type="submit" disabled={!interactive} className="search-submit" aria-label="Найти">
          <span>Найти</span>
          <Search size={20} />
        </button>
      </form>
      {open && choices.length > 0 && (
        <div
          className="suggestions"
          id="options"
          role="listbox"
          aria-label="Подсказки"
        >
          {choices.map((str, i) => (
            <button
              id={"opt" + i}
              type="button"
              role="option"
              aria-selected={i === index}
              onMouseDown={(e) => e.preventDefault()}
              key={str}
              onClick={() => go(str)}
            >
              <Search size={16} />
              {str}
              <ArrowUpLeft size={16} />
            </button>
          ))}
        </div>
      )}
      {status && (
        <button className="status" onClick={() => tell("")} role="status">
          {status} <X size={16} />
        </button>
      )}
    </div>
  );
}
