import { onSite, personalSession, privateHeaders, start } from "@/lib/personal";
export const runtime = "nodejs";
export async function GET(request: Request) {
  const session = await personalSession(request);
  return Response.json(
    { supported: onSite(request), sid: session?.sid ?? null },
    { headers: privateHeaders },
  );
}
export async function POST(request: Request) {
  return start(request);
}
