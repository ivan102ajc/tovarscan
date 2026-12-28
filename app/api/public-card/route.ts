import { readPublicCard } from "@/lib/personal";
export const runtime = "nodejs";
export async function POST(request: Request) {
  const bad = () => new Response(null, { status: 400 });
  const size = Number(request.headers.get("content-length"));
  if (
    size <= 0 ||
    size > 8500 ||
    request.headers.get("content-type") !== "application/json" ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return bad();
  try {
    const { id, card } = await request.json();
    if (
      typeof id !== "string" ||
      !/^online-[a-f0-9]{32}$/.test(id) ||
      typeof card !== "string"
    )
      return bad();
    const offer = await readPublicCard(id, card);
    if (offer)
      return Response.json([{ ...offer, publicCard: card }], {
        headers: { "Cache-Control": "private, no-store" },
      });
  } catch {
    /* only a server-authenticated public offer is accepted */
  }
  return bad();
}
