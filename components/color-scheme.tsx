"use client";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
const key = "tovarscan:theme";
export function ColorScheme() {
  const [dark, setDark] = useState(false);
  function apply(value: boolean) {
    document.documentElement.dataset.theme = value ? "black" : "light";
    setDark(value);
  }
  useEffect(() => {
    setDark(document.documentElement.dataset.theme === "black");
    function onStorage(e: StorageEvent) {
      if (e.key === key) apply(e.newValue === "black");
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  const title = dark ? "Включить светлую тему" : "Включить чёрную тему";
  return (
    <button
      type="button"
      className="color-scheme"
      aria-label={title}
      title={title}
      onClick={() => {
        apply(!dark);
        try {
          localStorage.setItem(key, dark ? "light" : "black");
        } catch {
          /* The active tab still works in private mode. */
        }
      }}
    >
      <Moon size={20} aria-hidden="true" />
      <Sun size={21} aria-hidden="true" />
    </button>
  );
}
