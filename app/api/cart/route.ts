import { markets } from "@/lib/market-links";
import { cartLimit, quantityLimit } from "@/lib/cart";
import type { Marketplace } from "@/lib/types";

// A private estimate, not a checkout amount. No identifiers or seller requests.
const headers = { "Cache-Control": "private, no-store" };
const invalid = (status = 400) => Response.json({ error: "invalid cart" }, { status, headers });
export async function POST(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return invalid(415);
  const limit = 24576;
  if (!request.body || Number(request.headers.get("content-length")) > limit) return invalid(413);
  try {
    const reader = request.body.getReader();
    const parts: Uint8Array[] = [];
    let bytes = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) { await reader.cancel(); return invalid(413); }
      parts.push(value);
    }
    const rows = JSON.parse(Buffer.concat(parts).toString("utf8"));
    if (!Array.isArray(rows) || rows.length > cartLimit) return invalid();
    let count = 0, missing = 0, sum = 0;
    const lines: (number | null)[] = [];
    const subtotals = new Map<Marketplace, number | null>();
    for (const { marketplace, quantity, price } of rows) {
      if (!markets.includes(marketplace) || !Number.isInteger(quantity) || quantity < 1 || quantity > quantityLimit) return invalid();
      count += quantity;
      if (price === null) {
        missing += quantity;
        lines.push(null);
        if (!subtotals.has(marketplace)) subtotals.set(marketplace, null);
        continue;
      }
      if (!Number.isFinite(price) || price < 0 || price > 1_000_000_000) return invalid();
      const cents = Math.round(price * 100);
      if (Math.abs(price - cents / 100) > 0.000001) return invalid();
      const line = cents * quantity;
      lines.push(line / 100);
      sum += line;
      subtotals.set(marketplace, (subtotals.get(marketplace) ?? 0) + line);
    }
    const amounts = Object.fromEntries([...subtotals].map(([m, v]) => [m, v === null ? null : v / 100]));
    return Response.json({
      count, missing, lines, markets: amounts,
      total: count && missing === count ? null : sum / 100,
    }, { headers });
  } catch { return invalid(); }
}
