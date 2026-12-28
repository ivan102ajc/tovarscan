import { marketplaceAdapters } from "@/lib/adapters";
import { marketplaces } from "@/lib/mock-data";
import { photoKey } from "@/lib/photo";
import { correctQuery, sortLabels } from "@/lib/search";
import type { SortOption } from "@/lib/types";
import { Catalog } from "@/components/catalog";
export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const get = (k: string) =>
    typeof params[k] === "string" ? params[k].slice(0, 160) : "";
  const raw = get("q").trim();
  const saved = get("saved") === "1";
  const q = saved ? correctQuery(raw) : raw;
  const demo = get("demo") === "1";
  const selected = marketplaces.filter(
    (m) =>
      params.sources === undefined || get("sources").split(",").includes(m),
  );
  const photo = get("photo").split(",").filter(Boolean).slice(0, 4);
  const sort = Object.hasOwn(sortLabels, get("sort"))
    ? (get("sort") as SortOption)
    : "relevance";
  const responses =
    raw && !saved && !demo && !photo.length
      ? []
      : await Promise.all(
          marketplaceAdapters.map((adapter) => adapter.search(q, demo)),
        );
  const results = responses
    .flat()
    .filter((p) => !photo.length || photo.includes(photoKey(p.images[0])));
  return (
    <Catalog
      key={JSON.stringify(params)}
      saved={saved}
      demo={demo}
      enabled={
        !process.env.VERCEL &&
        process.env.PRICEAPI_ENABLED === "1" &&
        !!process.env.PRICEAPI_KEY?.trim()
      }
      connection={get("connection")}
      raw={raw}
      query={q}
      initial={selected}
      offers={results}
      photo={photo}
      sortBy={sort}
      mode={
        get("sale")
          ? "sale"
          : get("fresh")
            ? "fresh"
            : get("best")
              ? "best"
              : ""
      }
    />
  );
}
