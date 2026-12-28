import { callback } from "@/lib/personal";
export const runtime = "nodejs";
export async function GET(request: Request) {
  return callback(request);
}
