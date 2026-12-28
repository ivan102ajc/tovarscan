"use client";
import { useSyncExternalStore } from "react";
import { useList, save } from "@/lib/store";
import type { Product } from "@/lib/types";
import { plural } from "@/lib/mock-data";

const subscribe = () => () => {};
export function SizeChoice({
  p,
  full = false,
}: {
  p: Product;
  full?: boolean;
}) {
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const key = `size:${p.id}`;
  const [selected] = useList(key);
  const choices = p.sizes;
  if (!choices?.length) {
    const value = p.characteristics.Размер;
    return value && !full ? (
      <div className="fixed-size">
        Размер: <b>{value}</b>
      </div>
    ) : null;
  }
  const current = choices.find((o) => o.label === selected);
  function choose(value: string) {
    save(key, value ? [value] : []);
  }
  if (!full)
    return (
      <select
        disabled={!ready}
        aria-label="Размер"
        className="tile-size"
        value={current?.label || ""}
        onChange={(e) => choose(e.target.value)}
      >
        <option value="">
          {plural(choices.length, ["размер", "размера", "размеров"])}
        </option>
        {choices.map(({ label, measurements }) => (
          <option key={label} value={label}>
            {label}
            {measurements.RU && measurements.RU !== label
              ? ` · ${measurements.RU} RU`
              : ""}
          </option>
        ))}
      </select>
    );
  return (
    <fieldset className="size-picker">
      <legend>Размер{current ? `: ${current.label}` : ""}</legend>
      <div className="size-options">
        {choices.map((o) => (
          <button
            disabled={!ready}
            type="button"
            key={o.label}
            aria-pressed={o === current}
            onClick={() => choose(o === current ? "" : o.label)}
          >
            {o.label}
          </button>
        ))}
      </div>
      {current && (
        <dl className="measurements" aria-live="polite">
          {Object.entries(current.measurements).map(([k, v]) => (
            <div key={k}>
              <dt>{k === "RU" ? "Российский размер" : k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="muted">
        Размерная сетка продавца. Выбор сохраняется на этом устройстве.
        Проверьте наличие и выберите размер на площадке.
      </p>
    </fieldset>
  );
}
