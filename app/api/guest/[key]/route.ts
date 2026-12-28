import { fetchCategory } from "@/lib/public-catalog";
import { sectionName } from "@/lib/category-index";
import { fetchWb } from "@/lib/wb-guest";
import type { Product } from "@/lib/types";
export const runtime = "nodejs";
// Public data only. No cookie, session, user query, PriceAPI or other paid fallback.
const cache = new Map<string, { until: number; items: Product[] }>();
const pending = new Map<string, Promise<Product[]>>();
let start = 0,
  used = 0;
export async function GET(
  req: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  const { key } = await params;
  const wb = /^wb-([1-9]\d{5,9})$/.exec(key);
  if (!wb && !sectionName(key)) return new Response(null, { status: 404 });
  if (req.headers.get("sec-fetch-site") === "cross-site")
    return new Response(null, { status: 403 });
  const hit = cache.get(key),
    now = Date.now();
  const reply = (items: Product[]) =>
    Response.json(
      items.map((item) => ({ ...item, guestSource: key })),
      {
        headers: {
          "Cache-Control": items.length
            ? "public, max-age=120, s-maxage=900"
            : "public, max-age=30, s-maxage=120",
        },
      },
    );
  if (hit && hit.until > now) return reply(hit.items);
  let work = pending.get(key);
  if (!work) {
    if (now - start >= 60000) {
      used = 0;
      start = now;
    }
    if (used >= 24 || pending.size >= 4)
      return new Response(null, {
        status: 429,
        headers: { "Retry-After": "60" },
      });
    used++;
    work = (wb ? fetchWb(wb[1]) : fetchCategory(key))
      .catch(() => [])
      .then((items) => {
        if (cache.size >= 100) cache.delete(cache.keys().next().value!);
        cache.set(key, {
          items,
          until: Date.now() + (items.length ? 900000 : 120000),
        });
        return items;
      })
      .finally(() => pending.delete(key));
    pending.set(key, work);
  }
  return reply(await work);
}
