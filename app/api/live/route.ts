import { liveSearch, maxPage, boundedText } from "@/lib/live-search";
import { publicCard } from "@/lib/personal";
import { markets } from "@/lib/market-links";
import type { SourcePage } from "@/lib/priceapi";
export const runtime = "nodejs";
export const maxDuration = 25;
const inFlight = new Map<string, Promise<SourcePage>>();
let windowStart = 0,
  used = 0;
function result(body: SourcePage, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
const error = (status: number) =>
  result({ state: "error", items: [], more: false }, status);
export async function POST(request: Request) {
  const host = request.headers.get("host") || new URL(request.url).host;
  const scheme = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)
    ? "http"
    : "https";
  const site = request.headers.get("sec-fetch-site");
  if (
    request.headers.get("origin") !== scheme + "://" + host ||
    (site && site !== "same-origin")
  )
    return error(403);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return error(415);
  if (!request.body || Number(request.headers.get("content-length")) > 2048)
    return error(413);
  try {
    const data = JSON.parse(await boundedText(request.body, 2048));
    const m = markets.find((m) => m === data?.marketplace),
      page = data?.page,
      resume = data?.resume,
      q = data?.query;
    if (
      !m ||
      typeof q !== "string" ||
      q.length > 160 ||
      !q.trim() ||
      /[\u0000-\u001f\u007f]|:\/\/|\S@\S/.test(q) ||
      !Number.isSafeInteger(page) ||
      page < 1 ||
      page > maxPage ||
      (resume !== undefined && (m !== "Яндекс Маркет" || page === 1 ||
        (resume !== "text" && resume !== "general"))) ||
      Object.keys(data).length !== (resume === undefined ? 3 : 4)
    )
      return error(400);
    const query = q.trim().replace(/\s+/g, " "),
      key = JSON.stringify([m, query, page, resume]);
    // Coalesce only simultaneous identical reads. A later submission is always new.
    let work = inFlight.get(key);
    if (!work) {
      const now = Date.now();
      if (now - windowStart >= 60000) {
        windowStart = now;
        used = 0;
      }
      if (inFlight.size >= 32 || used >= 180)
        return result({ state: "limit", items: [], more: false });
      used++;
      work = liveSearch(m, query, page, fetch, undefined, resume)
        .then(async (data) => {
          for (const row of data.items)
            if (!row.guestSource)
              row.publicCard = await publicCard(row).catch(() => undefined);
          return data;
        })
        .finally(() => inFlight.delete(key));
      inFlight.set(key, work);
    }
    return result(await work);
  } catch (e) {
    return error(e instanceof RangeError ? 413 : 400);
  }
}

