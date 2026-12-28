// No customer data: public category names and slugs only. Refresh manually.
import { writeFile } from "node:fs/promises";
const res = await fetch("https://market.yandex.ru/catalog", {
  signal: AbortSignal.timeout(15000),
  redirect: "error",
});
if (!res.ok) throw Error(`HTTP ${res.status}`);
const html = await res.text();
const index = new Map();
for (const [, slug, raw] of html.matchAll(
  /<a\b[^>]*?href="\/category\/([a-z0-9][a-z0-9-]{1,125})"[^>]*>(.*?)<\/a>/gs,
)) {
  const title = raw
    .replace(/<[^>]*>/g, "")
    .replaceAll("&amp;", "&")
    .trim();
  if (
    !/^[а-яёa-z0-9][а-яёa-z0-9 ,+&.()/-]{1,89}$/i.test(title) ||
    slug.startsWith("wb-") ||
    /18\+|эротич|интимн|для взрослых/i.test(title)
  )
    continue;
  index.set(slug, title);
}
if (index.size < 300) throw new Error("Неполный каталог, файл не изменён");
await writeFile(
  "data/public-index.json",
  JSON.stringify(Object.fromEntries([...index].sort()), null, 2) + "\n",
);
console.log("Категории", index.size);
