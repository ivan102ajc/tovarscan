import { createHash } from "node:crypto";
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
      // Bind a tab preference to this login without persisting the session handle.
      preferenceId: session
        ? createHash("sha256").update(session.sid).digest("hex")
        : null,
      expired: onSite(request) && !session && hasSessionCookie(request),
    },
    { headers: privateHeaders },
  );
}
export async function POST(request: Request) {
  return start(request);
}
