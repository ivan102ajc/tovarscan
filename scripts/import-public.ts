// Manual snapshot refresh: only normalized public fields, no access tokens or user queries.
import { createRequire } from "node:module";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { categoryUrl, fetchCategory } from "../lib/public-catalog";
import { sections } from "../lib/public-sections";
import { buildPhotoIndex } from "./photo-index";
const sharp = createRequire(require.resolve("next/package.json"))("sharp");
async function main() {
  const slugs = process.argv.slice(2);
  if (slugs.length === 1 && slugs[0] === "--photos-only") {
    await buildPhotoIndex(
      JSON.parse(await readFile("lib/snapshot.json", "utf8")),
    );
    return;
  }
  if (!slugs.length || slugs.some((s) => !sections.some(([k]) => k === s)))
    throw new Error("Укажите категории из lib/public-sections.ts");
  const snapshot = JSON.parse(await readFile("lib/snapshot.json", "utf8"));
  const sources = JSON.parse(await readFile("data/sources.json", "utf8"));
  const known = new Set(
    snapshot.map((o: { productUrl: string }) => o.productUrl),
  );
  await mkdir("public/offers", { recursive: true });
  for (const slug of slugs) {
    await delay(1100);
    let items;
    try {
      items = await fetchCategory(slug, 12500);
    } catch (e) {
      console.warn(slug, String(e));
      if (/captcha|HTTP (403|429)/.test(String(e))) break;
      continue;
    }
    let added = 0;
    for (let i = 0; i < items.length; i += 3) {
      const rows = await Promise.all(
        items.slice(i, i + 3).map(async (p) => {
          const {
            title,
            price,
            category,
            marketplace,
            productUrl,
            images,
            updatedAt,
            sourceId,
            seller,
            characteristics,
            rating,
            ratingsCount,
          } = p;
          const id = "ym-" + p.id.slice(7);
          if (known.has(productUrl) || Object.hasOwn(sources, id)) return;
          try {
            const res = await fetch(images[0], {
              redirect: "error",
              signal: AbortSignal.timeout(10500),
            });
            if (
              !res.ok ||
              !res.headers.get("content-type")?.startsWith("image/")
            )
              throw Error(`HTTP ${res.status}`);
            const bytes = Buffer.from(await res.arrayBuffer());
            if (bytes.length > 14000000) throw Error("Размер файла");
            const output = await sharp(bytes, { limitInputPixels: 45000000 })
              .rotate()
              .resize(850, 1050, { fit: "inside", withoutEnlargement: true })
              .webp({ quality: 85 })
              .toBuffer({ resolveWithObject: true });
            if (Math.min(output.info.width, output.info.height) < 120)
              throw Error("Размер фото");
            await writeFile(`public/offers/${id}-0.webp`, output.data);
          } catch (e) {
            console.warn("Пропуск фото", sourceId, String(e).slice(0, 55));
            return;
          }
          const gallery = images.slice(1);
          sources[id] = {
            page: categoryUrl(slug),
            title,
            photos: [images[0]],
            gallery,
          };
          known.add(productUrl);
          return {
            id,
            sourceId,
            title,
            productUrl,
            marketplace,
            category,
            seller,
            price,
            rating,
            ratingsCount,
            characteristics,
            updatedAt,
            origin: "category",
            imageCount: 1,
            gallery,
          };
        }),
      );
      for (const row of rows)
        if (row) {
          snapshot.push(row);
          added++;
        }
    }
    console.log(slug, added, "из", items.length);
    if (added) {
      await writeFile(
        "lib/snapshot.json",
        JSON.stringify(snapshot, null, 2) + "\n",
      );
      await writeFile(
        "data/sources.json",
        JSON.stringify(sources, null, 2) + "\n",
      );
    }
  }
  await buildPhotoIndex(snapshot);
  console.log("Всего", snapshot.length);
}
void main();
