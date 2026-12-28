import index from "../data/public-index.json";
import { sections } from "./public-sections";
import { categoryRoot } from "./section-words";
// Kept on the server. No user text, model numbers or account data enter a URL.
const names = new Map<string, string>([
  ...Object.entries(index),
  ...sections.map(([key, title]): [string, string] => [key, title]),
]);
export const sectionName = (slug: string) => names.get(slug);
const tokens = (q: string) =>
  q
    .toLowerCase()
    .replaceAll("ё", "е")
    .split(/[^а-яa-z0-9]+/)
    .filter(
      (w) =>
        w.length >= 3 &&
        !["для", "или", "под", "при", "без", "над"].includes(w),
    )
    .map(categoryRoot);
const lookup = [...names]
  .map(([key, title]) => ({ key, words: tokens(title) }))
  .filter(({ words }) => words.length > 0 && words.some((w) => /[а-я]/.test(w)))
  .sort((a, b) => b.words.length - a.words.length);
export function resolveSection(q: string) {
  if (!q || q.length > 160 || /https?:|@|\d(?:[\s()-]*\d){9}/i.test(q))
    return "";
  const terms = new Set(tokens(q));
  return lookup.find((r) => r.words.every((w) => terms.has(w)))?.key ?? "";
}
