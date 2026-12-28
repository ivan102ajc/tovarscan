import {
  hasSessionCookie,
  onSite,
  personalSession,
  privateHeaders,
  start,
} from "@/lib/personal";
export const runtime = "nodejs";
export async function GET(request: Request) {
  const session = await personalSession(request);
  return Response.json(
    {
      supported: onSite(request),
      sid: session?.sid ?? null,
      expired: onSite(request) && !session && hasSessionCookie(request),
    },
    { headers: privateHeaders },
  );
}
export async function POST(request: Request) {
  return start(request);
}
