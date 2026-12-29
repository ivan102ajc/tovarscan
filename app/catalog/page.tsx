import { marketplaceAdapters } from "@/lib/adapters";
import { catalogPath, marketplaces } from "@/lib/mock-data";
import { invalidEntry, searchEntry } from "@/lib/market-links";
import { redirect } from "next/navigation";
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
  const saved = get("saved") === "1";
  const demo = get("demo") === "1";
  const selected = marketplaces.filter(
    (m) =>
      params.sources === undefined || get("sources").split(",").includes(m),
  );
  const photo = get("photo").split(",").filter(Boolean).slice(0, 4);
  // Also handle a native form submission before the app is interactive.
  const entry = searchEntry(typeof params.q === "string" ? params.q : "", selected);
  if (!entry) return <div className="container page-shell" role="alert">{invalidEntry}</div>;
  const raw = entry.query;
  if (entry.fromLink) {
    const suffix = demo ? "&demo=1" : saved ? "&saved=1" : "";
    redirect(catalogPath(raw, entry.sources) + suffix);
  }
  const q = saved ? correctQuery(raw) : raw;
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
