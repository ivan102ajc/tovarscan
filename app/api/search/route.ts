import { markets } from "@/lib/market-links";
import { personalSession, readTicket } from "@/lib/personal";
import { searchPersonal, loadPhoto } from "@/lib/mcp-search";
import { emptyPage } from "@/lib/priceapi";
import { createProvider } from "@/lib/priceapi";
export const runtime = "nodejs";
export const maxDuration = 25;
const provider = createProvider({
  PRICEAPI_ENABLED: process.env.VERCEL
    ? undefined
    : process.env.PRICEAPI_ENABLED,
  PRICEAPI_KEY: process.env.PRICEAPI_KEY,
  PRICEAPI_DETAILS_PER_PAGE: process.env.PRICEAPI_DETAILS_PER_PAGE,
});
function result(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
export async function POST(request: Request) {
  const bad = (code: number) =>
    result({ state: "error", items: [], more: false }, code);
  // Next may construct request.url with localhost, even for an external Host.
  const host = request.headers.get("host") || new URL(request.url).host;
  const scheme = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)
    ? "http"
    : "https";
  const site = request.headers.get("sec-fetch-site");
  if (
    request.headers.get("origin") !== scheme + "://" + host ||
    (site && site !== "same-origin")
  )
    return bad(403);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return bad(415);
  if (!request.body || Number(request.headers.get("content-length")) > 8192)
    return bad(413);
  try {
    const reader = request.body.getReader(),
      chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 8192) {
        await reader.cancel();
        return bad(413);
      }
      chunks.push(value);
    }
    const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (data && typeof data === "object" && Object.hasOwn(data, "photo")) {
      const session = await personalSession(request);
      if (!session || session.sid !== data.session)
        return result(emptyPage("auth"));
      const target = await readTicket(session.sid, data.photo);
      if (!target) return bad(400);
      return result(await loadPhoto(session, target));
    }
    if (size > 2048) return bad(413);
    const market = markets.find((m) => m === data?.marketplace);
    const q = data?.query,
      page = data?.page;
    if (
      !market ||
      typeof q !== "string" ||
      !q.trim() ||
      q.length > 160 ||
      /[\u0000-\u001f]/.test(q) ||
      !Number.isInteger(page) ||
      page < 1 ||
      page > 50
    )
      return bad(400);
    if (Object.hasOwn(data, "session")) {
      const session = await personalSession(request);
      if (!session || session.sid !== data.session)
        return result(emptyPage("auth"));
      return result(await searchPersonal(session, market, q.trim(), page));
    }
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host))
      return result(emptyPage("disabled"));
    return result(await provider.search(market, q.trim(), page));
  } catch {
    return bad(400);
  }
}
