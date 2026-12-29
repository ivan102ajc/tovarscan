const { test } = require("node:test");
const assert = require("node:assert/strict");
const host = "https://tovarscan.vercel.app",
  root = host + "/api/priceapi";
const post = (body, origin = host, cookie = "") =>
  new Request(root, {
    method: "POST",
    headers: {
      origin,
      "content-type": "application/x-www-form-urlencoded",
      cookie,
    },
    body: new URLSearchParams(body),
  });
const field = {
  action: "login",
  q: "кофемашина A+B & #21",
  sources: "Wildberries,Ozon,invalid",
  next: "https://example.org",
};
test("Вход: только свой сайт, OAuth S256 и зашифрованный возврат к отобранным площадкам", async () => {
  const { POST } = require("../app/api/priceapi/route.ts");
  assert.equal((await POST(post(field, "https://other.example"))).status, 403);
  const start = await POST(post(field));
  assert.equal(start.status, 303);
  const url = new URL(start.headers.get("location"));
  assert.equal(
    url.origin + url.pathname,
    "https://priceapi.ru/oauth/authorize",
  );
  const p = url.searchParams;
  assert.equal(p.get("scope"), "mcp");
  assert.equal(p.get("redirect_uri"), root + "/callback");
  assert.equal(p.get("resource"), "https://priceapi.ru/mcp");
  assert.equal(p.get("code_challenge_method"), "S256");
  assert.match(p.get("code_challenge"), /^[a-zA-Z0-9_-]{43}$/);
  assert.ok(!p.has("code_verifier"));
  assert.ok(!url.href.includes("A%2BB"));
  const cookie = start.headers.get("set-cookie");
  for (const v of ["__Host-", "HttpOnly", "Secure", "SameSite=Lax", "Path=/"])
    assert.ok(cookie.includes(v), v);
  assert.ok(!cookie.includes(p.get("state")));
  const next = await POST(post(field));
  assert.notEqual(
    new URL(next.headers.get("location")).searchParams.get("state"),
    p.get("state"),
  );
  const { GET } = require("../app/api/priceapi/callback/route.ts");
  const back = (pars, bytes = cookie.split(";")[0]) =>
    GET(
      new Request(root + "/callback?" + new URLSearchParams(pars), {
        headers: { cookie: bytes },
      }),
    );
  const wrong = await back({ state: "invalid", code: "never-use" });
  assert.equal(wrong.status, 303);
  assert.match(wrong.headers.get("location"), /connection=invalid/);
  const cancel = await back({ state: p.get("state"), error: "access_denied" });
  const page = new URL(cancel.headers.get("location"));
  assert.equal(page.origin, host);
  assert.equal(page.pathname, "/catalog");
  assert.equal(page.searchParams.get("q"), field.q);
  assert.equal(page.searchParams.get("sources"), "Wildberries,Ozon");
  assert.equal(page.searchParams.get("connection"), "cancelled");
  assert.match(cancel.headers.get("set-cookie"), /Max-Age=0/);
  assert.match(cancel.headers.get("cache-control"), /no-store/);
  assert.equal(cancel.headers.get("referrer-policy"), "no-referrer");
});
const example = require("./fixtures/search.json");
async function grant() {
  const { POST } = require("../app/api/priceapi/route.ts");
  const { GET } = require("../app/api/priceapi/callback/route.ts");
  const start = await POST(post(field)),
    url = new URL(start.headers.get("location")),
    state = url.searchParams.get("state");
  const r = await GET(
    new Request(
      root + "/callback?" + new URLSearchParams({ state, code: "local-grant" }),
      { headers: { cookie: start.headers.get("set-cookie").split(";")[0] } },
    ),
  );
  assert.match(r.headers.get("location"), /connection=ready/);
  assert.ok(!r.headers.get("location").includes("local-grant"));
  const c = r.headers
    .getSetCookie()
    .find((s) => s.startsWith("__Host-ts-session="));
  assert.match(c, /SameSite=Strict/);
  assert.ok(!c.includes("local-bearer"));
  return c.split(";")[0];
}
const send = (
  sid,
  cookie,
  marketplace = "Wildberries",
  query = example.query,
  page = 1,
) =>
  require("../app/api/search/route.ts")
    .POST(
      new Request(host + "/api/search", {
        method: "POST",
        headers: { origin: host, cookie, "content-type": "application/json" },
        body: JSON.stringify({ marketplace, query, page, session: sid }),
      }),
    )
    .then((r) => r.json());
test("Вход и запрос через MCP: только сессия своего браузера и бесплатный тариф, полный выход без передачи ключа", async (t) => {
  const fixture = require("./mcp-fixture.cjs");
  const log = [];
  t.mock.method(globalThis, "fetch", fixture.handler(log));
  const { GET, POST } = require("../app/api/priceapi/route.ts");
  const inspect = async (cookie) =>
    (await GET(new Request(root, { headers: { cookie } }))).json();
  const cookie = await grant();
  const current = await inspect(cookie);
  assert.ok(current.sid);
  assert.ok(!JSON.stringify(current).includes("local-bearer"));
  assert.equal((await inspect("")).sid, null);
  assert.equal((await inspect(cookie + "altered")).sid, null);
  assert.equal((await inspect(cookie + "altered")).expired, true);
  assert.equal((await inspect("")).expired, false);
  assert.equal(current.expired, false);
  assert.equal((await send("mismatched", cookie)).state, "auth");
  assert.equal((await send(current.sid, "")).state, "auth");
  assert.equal(log.filter((v) => v.name === "search_products").length, 0);
  const a = await send(current.sid, cookie);
  assert.equal(a.state, "ok");
  assert.equal(a.items[0].productUrl, example.items[0].url);
  assert.equal(a.cost, example.cost);
  assert.ok(!JSON.stringify(a).includes("local-bearer"));
  const second = await send(current.sid, cookie);
  assert.deepEqual(a.items, second.items);
  assert.equal(second.cost, 0);
  assert.equal(log.filter((v) => v.name === "search_products").length, 1);
  const other = await grant();
  const { sid } = await inspect(other);
  assert.notEqual(sid, current.sid);
  assert.equal((await send(current.sid, other)).state, "auth");
  assert.equal((await send(sid, other)).state, "ok");
  assert.equal(log.filter((v) => v.name === "search_products").length, 2);
  const end = await POST(post({ ...field, action: "logout" }, host, cookie));
  assert.ok(
    end.headers
      .getSetCookie()
      .some(
        (v) => v.startsWith("__Host-ts-session=;") && v.includes("Max-Age=0"),
      ),
  );
});
test("Не обращаться к поиску при платном плане или исчерпанной квоте", async (t) => {
  const fixture = require("./mcp-fixture.cjs");
  const log = [];
  const account = { active: true, plan: "paid", requests_left: 15 };
  t.mock.method(globalThis, "fetch", fixture.handler(log, account));
  for (const [plan, left, status] of [
    ["paid", 15, "plan"],
    ["free", 0, "limit"],
  ]) {
    account.plan = plan;
    account.requests_left = left;
    const cookie = await grant(),
      { sid } = await (
        await require("../app/api/priceapi/route.ts").GET(
          new Request(root, { headers: { cookie } }),
        )
      ).json();
    assert.equal((await send(sid, cookie)).state, status);
  }
  assert.equal(log.filter((v) => v.name === "search_products").length, 0);
});
test("Даже после успешного поиска повторно проверяем тариф перед новой страницей", async (t) => {
  const fixture = require("./mcp-fixture.cjs");
  const log = [];
  const account = {
    active: true,
    plan: "trial",
    paid_until: null,
    requests_left: 100,
  };
  t.mock.method(globalThis, "fetch", fixture.handler(log, account));
  const cookie = await grant(),
    { sid } = await (
      await require("../app/api/priceapi/route.ts").GET(
        new Request(root, { headers: { cookie } }),
      )
    ).json();
  assert.equal((await send(sid, cookie)).state, "ok");
  account.plan = "business";
  assert.equal(
    (await send(sid, cookie, "Wildberries", example.query, 2)).state,
    "plan",
  );
  account.plan = "free";
  account.paid_until = "2027-01-21T00:00:00Z";
  assert.equal(
    (await send(sid, cookie, "Wildberries", example.query, 2)).state,
    "plan",
  );
  account.paid_until = null;
  delete account.requests_left;
  assert.equal(
    (await send(sid, cookie, "Wildberries", example.query, 2)).state,
    "unverified",
  );
  account.requests_left = 12;
  account.active = false;
  assert.equal((await send(sid, cookie, "Wildberries", example.query, 2)).state, "plan");
  assert.equal(log.filter((v) => v.name === "search_products").length, 1);
});

test("Остаток: только своя сессия, без поиска, фото и раскрытия аккаунта", async (t) => {
  const log = [], account = {
    plan: "trial", active: true, paid_until: null, requests_left: 37,
    email: "private@example.invalid",
  };
  t.mock.method(globalThis, "fetch", require("./mcp-fixture.cjs").handler(log, account));
  const { POST } = require("../app/api/priceapi/balance/route.ts");
  const cookie = await grant();
  const { sid } = await (await require("../app/api/priceapi/route.ts").GET(
    new Request(root, { headers: { cookie } }),
  )).json();
  const check = (headers = {}) => POST(new Request(root + "/balance", {
    method: "POST",
    headers: { origin: host, cookie, "x-tovarscan-session": sid, ...headers },
  }));
  for (const bad of [{ origin: "https://example.org" }, { "sec-fetch-site": "cross-site" },
    { cookie: "" }, { "x-tovarscan-session": "other" }])
    assert.ok((await check(bad)).status >= 400);
  assert.equal(log.length, 0);
  for (const [left, state] of [[37, "ok"], [0, "limit"], [-1, "unverified"], [null, "unverified"]]) {
    account.requests_left = left;
    const res = await check();
    assert.match(res.headers.get("cache-control"), /no-store/);
    assert.deepEqual(await res.json(), left >= 0 && left !== null ? { state, remaining: left } : { state });
  }
  account.plan = "paid";
  account.requests_left = 77;
  assert.deepEqual(await (await check()).json(), { state: "plan" });
  assert.deepEqual(log.filter((v) => v.name).map((v) => v.name), Array(5).fill("get_account"));
});

test("При положительном остатке временные ограничения не означают исчерпание квоты", async (t) => {
  const fixture = require("./mcp-fixture.cjs").handler([], {
    plan: "free", active: true, paid_until: null, requests_left: 37,
  });
  let fault, searches = 0;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    if (String(url) === "https://priceapi.ru/mcp" && opts?.method === "POST") {
      const { id, params } = JSON.parse(opts.body);
      if (params?.name === "search_products") {
        searches++;
        if (typeof fault === "number") return new Response(null, { status: fault });
        if (fault === "http-quota") return Response.json({ error: { code: "quota_exceeded" } }, { status: 429 });
        const body = fault === "pending" ? { status: "pending" } : { error: { code: fault } };
        return Response.json({ jsonrpc: "2.0", id, result: {
          isError: fault !== "pending", content: [{ type: "text", text: JSON.stringify(body) }],
        } });
      }
    }
    return fixture(url, opts);
  });
  const cookie = await grant();
  const { sid } = await (await require("../app/api/priceapi/route.ts").GET(
    new Request(root, { headers: { cookie } }),
  )).json();
  for (const [code, state] of [["rate_limited", "busy"], [429, "busy"], ["quota_exceeded", "limit"],
    ["http-quota", "limit"], ["no_subscription", "plan"], ["invalid_key", "auth"], ["pending", "pending"], ["no_answer", "timeout"]]) {
    fault = code;
    const before = searches;
    assert.equal((await send(sid, cookie)).state, state, String(code));
    assert.equal(searches, before + 1);
  }
});

test("Фото: только найденный товар в своей сессии, контроль бесплатного лимита, повтор без расходов", async (t) => {
  const fixture = require("./mcp-fixture.cjs"),
    log = [],
    account = { active: true, plan: "free", requests_left: 30 };
  t.mock.method(globalThis, "fetch", fixture.handler(log, account));
  const { GET } = require("../app/api/priceapi/route.ts");
  const session = async () => {
    const cookie = await grant();
    const { sid } = await (
      await GET(new Request(root, { headers: { cookie } }))
    ).json();
    return { sid, cookie };
  };
  const a = await session(),
    b = await session();
  const data = await send(a.sid, a.cookie, "Ozon", "проверка фото");
  assert.ok(data.items.length >= 2);
  const [one, two] = data.items;
  assert.equal(one.images.length, 0);
  const photo = (ticket, s = a) =>
    require("../app/api/search/route.ts")
      .POST(
        new Request(host + "/api/search", {
          method: "POST",
          headers: {
            origin: host,
            cookie: s.cookie,
            "content-type": "application/json",
          },
          body: JSON.stringify({ session: s.sid, photo: ticket }),
        }),
      )
      .then((r) => r.json());
  const ticket = data.tickets?.[one.id];
  assert.ok(ticket, "Нет разрешения на фото из выдачи");
  for (const v of [
    await photo(ticket, b),
    await photo(ticket + "a"),
    await photo(one.productUrl),
  ])
    assert.notEqual(v.state, "ok");
  assert.equal(
    log.some((v) => v.name === "get_details"),
    false,
  );
  const read = await photo(ticket);
  assert.equal(read.state, "ok");
  assert.equal(read.cost, 1);
  assert.equal(read.photo.id, one.id);
  assert.deepEqual(read.photo.images, [
    require("../data/sources.json")[fixture.oz[0].id].photos[0],
  ]);
  assert.equal((await photo(ticket)).cost, 0);
  account.plan = "business";
  assert.equal((await photo(data.tickets[two.id])).state, "plan");
  account.plan = "free";
  account.requests_left = 0;
  assert.equal((await photo(data.tickets[two.id])).state, "limit");
  assert.equal(log.filter((v) => v.name === "get_details").length, 1);
});

test("Сеанс переживает смену сборки, но не смену серверного ключа", async (t) => {
  const { randomBytes } = require("node:crypto");
  const { GET } = require("../app/api/priceapi/route.ts");
  const previous = process.env.TOVARSCAN_SESSION_KEY;
  t.after(() => {
    if (previous === undefined) delete process.env.TOVARSCAN_SESSION_KEY;
    else process.env.TOVARSCAN_SESSION_KEY = previous;
  });
  t.mock.method(globalThis, "fetch", require("./mcp-fixture.cjs").handler([]));
  const fixed = randomBytes(32).toString("hex");
  process.env.TOVARSCAN_SESSION_KEY = fixed;
  const cookie = await grant();
  const inspect = async () =>
    (await (await GET(new Request(root, { headers: { cookie } }))).json()).sid;
  const sid = await inspect();
  assert.ok(sid);
  process.env.TOVARSCAN_SESSION_KEY = randomBytes(32).toString("hex");
  assert.equal(await inspect(), null, "Чужой ключ не должен принимать сеанс");
  process.env.TOVARSCAN_SESSION_KEY = "invalid";
  assert.equal(await inspect(), null);
  process.env.TOVARSCAN_SESSION_KEY = fixed;
  // The new deployment has no access to the build-local file from the old one.
  const old = process.cwd();
  t.mock.method(process, "cwd", () => require("node:path").join(old, "tests"));
  assert.equal(await inspect(), sid);
});
