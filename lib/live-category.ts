import { resolveSection, sectionName } from "./category-index";
import { categoryFor } from "./public-sections";
import { categoryRoot } from "./section-words";
import type { Product } from "./types";

// Only navigation hints are local. Never load offers, seller IDs or prices here.
const aliases = new Map(Object.entries({
  телефон: "смартфон", телефоны: "смартфоны", мобильник: "смартфон",
  мышка: "мышь", мышки: "мыши", часики: "часы", часов: "часы",
  айфон: "iphone", эппл: "apple", самсунг: "samsung", галакси: "galaxy",
  сяоми: "xiaomi", редми: "redmi", касио: "casio", лоджитек: "logitech",
  эйрподс: "airpods", макбук: "macbook", про: "pro", макс: "max",
}));
function words(value: string) {
  return (value.toLowerCase().replaceAll("ё", "е").match(/[а-яa-z0-9]+/g) || [])
    .map((word) => aliases.get(word) ?? word);
}
const families: [RegExp, string][] = [
  [/^(?:logitech )?mx (?:master|anywhere)\b|^logitech (?:g|m)\d/, "myshi"],
  [/^(?:apple )?iphone\b|^(?:samsung )?galaxy (?:[sam]\d|z )|^(?:xiaomi )?(?:redmi|poco)\b/, "smartfony"],
  [/^(?:apple )?macbook\b|^(?:asus )?(?:zenbook|vivobook)\b|^(?:lenovo )?thinkpad\b/, "noutbuki"],
  [/^(?:apple )?ipad\b|^(?:samsung )?galaxy tab\b/, "planshety"],
  [/^(?:apple )?airpods\b|^jbl (?:tune|wave|live)\b|^sony w[fh]\b/, "naushniki"],
  [/^jbl (?:flip|charge|go|xtreme)\b/, "portativnaya-akustika"],
  [/^casio\b|^g shock\b/, "chasy"],
  [/^(?:nvidia )?(?:geforce )?(?:gtx|rtx)\b|^(?:amd )?radeon\b/, "videokarty"],
  [/^(?:amd )?ryzen\b|^intel core\b/, "protsessory"],
];

export function liveCategory(query: string) {
  if (!/^[а-яёa-z0-9 -]{2,160}$/i.test(query)) return;
  const terms = words(query);
  const text = terms.join(" ");
  const base = resolveSection(text) || categoryFor(text) ||
    families.find(([pattern]) => pattern.test(text))?.[1];
  if (!base) return;
  const category = sectionName(base);
  if (!category) return;
  const roots = new Set(words(category).map(categoryRoot));
  const extra = terms.filter((w) => !roots.has(categoryRoot(w)) && w !== "для");
  // Model pages use the category plus the actual series, not a curated SKU list.
  const model = extra.filter((word) => /^[a-z0-9]+$/.test(word)).join("-");
  let slug = base;
  if (model && model !== base && /[a-z]/.test(model)) {
    if (base === "smartfony" && /^(?:apple-)?iphone-\d/.test(model))
      slug += "-" + model.replace(/^(?:apple-)?iphone-/, "");
    else if (base === "naushniki" && /^jbl-tune-/.test(model))
      slug = `besprovodnyye-naushniki-${model}`;
    else slug += `-${model}`;
  }
  if (!/^[a-z0-9][a-z0-9-]{1,125}$/.test(slug)) return;
  return {
    slug, category,
    matches(p: Product) {
      const title = words(p.title);
      if (model && /^(чехол|накладка|пленка|стекло|ремешок|кабель|футляр|амбушюры|ножки|коврик|адаптер|аккумулятор) /.test(title.join(" ")) &&
          !terms.includes(title[0])) return false;
      const evidence = new Set([...title, ...words(p.characteristics.Бренд || ""),
        ...words(p.characteristics.Модель || "")]);
      const traits = new Set(words(Object.values(p.characteristics).join(" ")).map(categoryRoot));
      return extra.every((word) => evidence.has(word) ||
        (/^[а-я]{3,}$/.test(word) && (traits.has(categoryRoot(word)) ||
          title.some((t) => categoryRoot(t) === categoryRoot(word)))));
    },
  };
}
