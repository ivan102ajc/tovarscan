import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { resource } from "./personal";
import { parsePage, emptyPage, type SourcePage } from "./priceapi";
import { siteFor } from "./market-links";
import type { Marketplace } from "./types";

type Session = { sid: string; access: string };
const pages = new Map<string, { until: number; page: SourcePage }>();
const pending = new Map<string, Promise<SourcePage>>();
const starts: number[] = [];
// Cache only data for the current browser session. Never keep tokens or clients here.
function isRecord(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}
function errorState(value: unknown): SourcePage["state"] {
  const err = isRecord(value) && isRecord(value.error) ? value.error : value;
  const code = isRecord(err) ? err.code : null;
  if (
    code === 401 ||
    code === 403 ||
    code === "invalid_key" ||
    code === "unauthorized"
  )
    return "auth";
  if (
    code === 402 ||
    code === 429 ||
    code === "limit_exceeded" ||
    code === "rate_limited" ||
    code === "quota_exceeded"
  )
    return "limit";
  if (code === 202 || (isRecord(value) && value.status === "pending"))
    return "pending";
  return "error";
}
async function request(
  session: Session,
  m: Marketplace,
  query: string,
  page: number,
): Promise<SourcePage> {
  const client = new Client({ name: "tovarscan", version: "1.0.0" });
  const deadline = AbortSignal.timeout(21000);
  const transport = new StreamableHTTPClientTransport(new URL(resource), {
    requestInit: { headers: { Authorization: `Bearer ${session.access}` } },
    fetch: async (url, init) => {
      if (String(url) !== resource) throw Error("Unknown resource");
      // No server notifications or background SSE subscription needed for a single search.
      if (init?.method === "GET") return new Response(null, { status: 405 });
      if (init?.method !== "POST") throw Error("Unexpected request");
      const response = await fetch(resource, {
        ...init,
        cache: "no-store",
        redirect: "error",
        signal: init.signal
          ? AbortSignal.any([deadline, init.signal])
          : deadline,
      });
      if (!response.body) return response;
      let bytes = 0;
      const limited = response.body.pipeThrough(
        new TransformStream<Uint8Array, Uint8Array>({
          transform(chunk, controller) {
            bytes += chunk.byteLength;
            if (bytes > 2000000) throw Error("Response too large");
            controller.enqueue(chunk);
          },
        }),
      );
      return new Response(limited, {
        status: response.status,
        headers: response.headers,
      });
    },
  });
  async function call(
    name: "get_account" | "search_products",
    args: Record<string, unknown>,
  ) {
    const value = await client.callTool({ name, arguments: args }, undefined, {
      signal: deadline,
      timeout: 18000,
    });
    let body: unknown = value.structuredContent;
    if (!body && Array.isArray(value.content)) {
      const content = value.content.find((part) => part?.type === "text");
      if (typeof content?.text === "string") body = JSON.parse(content.text);
    }
    if (isRecord(body) && isRecord(body.result)) body = body.result;
    if (value.isError || !isRecord(body) || body.error) throw body;
    return body;
  }
  async function check(): Promise<SourcePage["state"]> {
    const info = await call("get_account", {});
    if (
      (info.plan !== "free" && info.plan !== "trial") ||
      info.paid_until != null
    )
      return "plan";
    if (
      info.active !== true ||
      typeof info.requests_left !== "number" ||
      !Number.isSafeInteger(info.requests_left) ||
      info.requests_left <= 0
    )
      return "limit";
    return "ok";
  }
  try {
    await client.connect(transport, { timeout: 6000, signal: deadline });
    // A fresh quota check before every uncached call, including pagination and retries.
    const state = await check();
    if (state !== "ok") return emptyPage(state);
    const data = await call("search_products", {
      site: siteFor(m),
      query,
      page,
    });
    if (!Array.isArray(data.items)) return emptyPage(errorState(data));
    const result = parsePage(m, query, page, data);
    if (
      typeof data.cost === "number" &&
      Number.isSafeInteger(data.cost) &&
      data.cost >= 0
    )
      result.cost = data.cost;
    return result;
  } catch (e) {
    return emptyPage(errorState(e));
  } finally {
    await client.close().catch(() => {});
  }
}
export async function searchPersonal(
  session: Session,
  m: Marketplace,
  query: string,
  page: number,
): Promise<SourcePage> {
  const id = JSON.stringify([session.sid, m, query, page]);
  const now = Date.now();
  for (const [k, v] of pages) if (v.until <= now) pages.delete(k);
  const prior = pages.get(id);
  if (prior) return { ...prior.page, cost: 0 };
  const work = pending.get(id);
  if (work) return { ...(await work), cost: 0 };
  while (starts.length && starts[0] <= now - 60000) starts.shift();
  if (starts.length >= 60 || pending.size >= 20) return emptyPage("limit");
  starts.push(now);
  const task = request(session, m, query, page).catch(() => emptyPage("error"));
  pending.set(id, task);
  try {
    const result = await task;
    if (result.state === "ok" || result.state === "partial") {
      if (pages.size >= 64) pages.delete(pages.keys().next().value!);
      pages.set(id, { until: Date.now() + 300000, page: result });
    }
    return result;
  } finally {
    pending.delete(id);
  }
}
