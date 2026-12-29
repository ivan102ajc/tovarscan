import { onSite, personalSession, privateHeaders, site } from "@/lib/personal";
import { readBalance } from "@/lib/mcp-search";

export const runtime = "nodejs";
export const maxDuration = 18;

// Read-only account lookup. No input here can select a product or a search.
export async function POST(request: Request) {
  const reply = (data: unknown, status = 200) =>
    Response.json(data, { headers: privateHeaders, status });
  const from = request.headers.get("sec-fetch-site");
  if (!onSite(request) || request.headers.get("origin") !== site ||
      (from && from !== "same-origin")) return reply({ state: "auth" }, 403);
  const session = await personalSession(request);
  if (!session || session.sid !== request.headers.get("x-tovarscan-session"))
    return reply({ state: "auth" }, 401);
  try {
    return reply(await readBalance(session));
  } catch {
    return reply({ state: "unverified" }, 503);
  }
}
