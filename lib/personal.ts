import { deflateRawSync, inflateRawSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { EncryptJWT, jwtDecrypt, type JWTPayload } from "jose";
import * as oauth from "oauth4webapi";
import { markets, productNumber } from "./market-links";
import type { Product } from "./types";

// Public OAuth client: exactly one registered callback. Never take the issuer,
// resource or callback from request headers, query params or discovery redirects.
export const site = "https://tovarscan.vercel.app";
const issuer = "https://priceapi.ru";
const authorizationServer = { issuer, token_endpoint: issuer + "/oauth/token" };
const client = { client_id: "mcp_e25a508f61e52e164dbcbbb38204117b" };
const redirect = site + "/api/priceapi/callback";
export const resource = issuer + "/mcp";
const loginCookie = "__Host-ts-connect";
const sessionCookie = "__Host-ts-session";
export const hasSessionCookie = (r: Request) =>
  (r.headers.get("cookie") || "")
    .split(";")
    .some((s) => s.trim().startsWith(sessionCookie + "="));
export const privateHeaders = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex",
};
export const onSite = (r: Request) =>
  (r.headers.get("host") || new URL(r.url).host) === new URL(site).host;
function sessionKey() {
  // Production sessions must outlive a deployment, but never a key rotation.
  const secret = process.env.TOVARSCAN_SESSION_KEY;
  if (secret !== undefined || process.env.VERCEL_ENV === "production") {
    if (!secret || !/^[a-f0-9]{64}$/i.test(secret))
      throw Error("Missing session configuration");
    return Buffer.from(secret, "hex");
  }
  const key = readFileSync(join(process.cwd(), ".tovarscan/session.key"));
  if (key.byteLength !== 32) throw Error("Missing session configuration");
  return key;
}
function cookie(name: string, value: string, ttl: number) {
  if (value.length > 3700) throw Error("Session too large");
  return `${name}=${value}; Path=/; Max-Age=${ttl}; HttpOnly; Secure; SameSite=${name === loginCookie ? "Lax" : "Strict"}`;
}
async function encrypt(name: string, fields: JWTPayload, ttl: number) {
  return new EncryptJWT(fields)
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setIssuedAt()
    .setIssuer(site)
    .setAudience(name)
    .setExpirationTime(Math.floor(Date.now() / 1000) + ttl)
    .encrypt(sessionKey());
}
async function seal(name: string, fields: JWTPayload, ttl: number) {
  return cookie(name, await encrypt(name, fields, ttl), ttl);
}
async function open(r: Request, name: string) {
  if (!onSite(r)) return;
  const values = (r.headers.get("cookie") || "")
    .split(";")
    .map((s) => s.trim())
    .filter((s) => s.startsWith(name + "="));
  if (values.length !== 1 || values[0].length > 3800) return;
  return decrypt(name, values[0].slice(name.length + 1));
}
async function decrypt(name: string, value: string) {
  try {
    const { payload } = await jwtDecrypt(value, sessionKey(), {
      issuer: site,
      audience: name,
      keyManagementAlgorithms: ["dir"],
      contentEncryptionAlgorithms: ["A256GCM"],
      requiredClaims: ["exp", "iat"],
    });
    return payload;
  } catch {
    return;
  }
}
// Only an actual response from this session can authorize a details lookup.
// The browser never supplies a destination, API key or arbitrary tool arguments.
export type PhotoTarget = Pick<
  Product,
  "id" | "marketplace" | "productUrl" | "seller"
>;
const photoAudience = "tovarscan-photo";
export function photoTicket(
  sid: string,
  { id, marketplace, productUrl, seller }: PhotoTarget,
) {
  return encrypt(
    photoAudience,
    { sid, id, marketplace, productUrl, seller },
    1800,
  );
}
export async function readTicket(
  sid: string,
  value: unknown,
): Promise<PhotoTarget | undefined> {
  if (typeof value !== "string" || value.length > 7800) return;
  const data = await decrypt(photoAudience, value);
  if (!data || data.sid !== sid) return;
  const { id, productUrl, seller } = data;
  const marketplace = markets.find((m) => m === data.marketplace);
  if (
    !marketplace ||
    typeof id !== "string" ||
    typeof productUrl !== "string" ||
    !productNumber(marketplace, productUrl) ||
    typeof seller !== "string"
  )
    return;
  return { id, marketplace, productUrl, seller };
}
export async function personalSession(r: Request) {
  const s = await open(r, sessionCookie);
  if (typeof s?.access !== "string" || typeof s.sid !== "string") return;
  return { access: s.access, sid: s.sid };
}
function back(q: string, sources: string, connection: string) {
  const u = new URL("/catalog", site);
  if (q) u.searchParams.set("q", q);
  if (sources) u.searchParams.set("sources", sources);
  u.searchParams.set("connection", connection);
  return new Response(null, {
    status: 303,
    headers: {
      ...privateHeaders,
      location: u.href,
      "Set-Cookie": cookie(loginCookie, "", 0),
    },
  });
}
export async function start(r: Request) {
  const reject = (status: number) =>
    new Response(null, { status, headers: privateHeaders });
  if (
    !onSite(r) ||
    r.headers.get("origin") !== site ||
    !["same-origin", null].includes(r.headers.get("sec-fetch-site"))
  )
    return reject(403);
  if (
    r.headers.get("content-type")?.split(";")[0] !==
    "application/x-www-form-urlencoded"
  )
    return reject(415);
  if (!r.body || Number(r.headers.get("content-length")) > 4096)
    return reject(413);
  const reader = r.body.getReader(),
    chunks: Uint8Array[] = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.length;
    if (n > 4096) {
      await reader.cancel();
      return reject(413);
    }
    chunks.push(value);
  }
  const form = new URLSearchParams(Buffer.concat(chunks).toString("utf8"));
  const q = (form.get("q") || "").trim();
  if (q.length > 160 || /[\x00-\x1f]/.test(q)) return reject(400);
  const selected = (form.get("sources") || "").split(",");
  const sources = markets.filter((m) => selected.includes(m)).join(",");
  if (form.get("action") === "logout") {
    const response = back(q, sources, "off");
    response.headers.append("Set-Cookie", cookie(sessionCookie, "", 0));
    return response;
  }
  if (form.get("action") !== "login") return reject(400);
  const verifier = oauth.generateRandomCodeVerifier(),
    state = oauth.generateRandomState();
  const url = new URL("/oauth/authorize", issuer);
  url.search = new URLSearchParams({
    ...client,
    redirect_uri: redirect,
    response_type: "code",
    resource,
    scope: "mcp",
    state,
    code_challenge: await oauth.calculatePKCECodeChallenge(verifier),
    code_challenge_method: "S256",
  }).toString();
  return new Response(null, {
    status: 303,
    headers: {
      ...privateHeaders,
      location: url.href,
      "Set-Cookie": await seal(
        loginCookie,
        { state, verifier, q, sources },
        900,
      ),
    },
  });
}
export async function callback(r: Request) {
  const params = new URL(r.url).searchParams;
  const f = await open(r, loginCookie);
  if (
    !f ||
    typeof f.verifier !== "string" ||
    typeof f.state !== "string" ||
    typeof f.q !== "string" ||
    typeof f.sources !== "string" ||
    params.getAll("state").length !== 1 ||
    f.state !== params.get("state")
  )
    return back("", "", "invalid");
  if (params.has("error")) return back(f.q, f.sources, "cancelled");
  try {
    const grant = oauth.validateAuthResponse(
      authorizationServer,
      client,
      params,
      f.state,
    );
    const raw = await oauth.authorizationCodeGrantRequest(
      authorizationServer,
      client,
      oauth.None(),
      grant,
      redirect,
      f.verifier,
      {
        additionalParameters: { resource },
        signal: AbortSignal.timeout(8500),
        [oauth.customFetch]: (url, opts) =>
          fetch(url, { ...opts, cache: "no-store", redirect: "error" }),
      },
    );
    const result = await oauth.processAuthorizationCodeResponse(
      authorizationServer,
      client,
      raw,
    );
    if (
      result.token_type.toLowerCase() !== "bearer" ||
      !result.access_token ||
      /\s/.test(result.access_token) ||
      (result.scope && !result.scope.split(" ").includes("mcp"))
    )
      throw Error();
    const ttl = Math.min(604800, Math.floor(result.expires_in ?? 86400));
    if (ttl < 1) throw Error();
    const response = back(f.q, f.sources, "ready");
    response.headers.append(
      "Set-Cookie",
      await seal(
        sessionCookie,
        { access: result.access_token, sid: oauth.generateRandomState() },
        ttl,
      ),
    );
    return response;
  } catch {
    return back(f.q, f.sources, "failed");
  }
}
// A portable copy of a public offer, not a session or authorization to fetch a URL.
// This separate audience cannot be used as a login, search or photo ticket.
const cardAudience = "tovarscan-public-card";
export async function publicCard(item: Product) {
  const data = deflateRawSync(JSON.stringify(item)).toString("base64url");
  if (data.length > 5500) return;
  return encrypt(cardAudience, { data }, 7 * 86400);
}
export async function readPublicCard(id: string, value: string) {
  if (value.length > 8000) return;
  const payload = await decrypt(cardAudience, value);
  if (typeof payload?.data !== "string") return;
  const row = JSON.parse(
    inflateRawSync(Buffer.from(payload.data, "base64url"), {
      maxOutputLength: 65536,
    }).toString("utf8"),
  ) as Product;
  if (row.id === id && row.online === true) return row;
}
