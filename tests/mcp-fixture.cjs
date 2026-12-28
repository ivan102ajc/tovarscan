// Offline test transport, never imported by the application.
const assert = require("node:assert/strict");
const example = require("./fixtures/search.json");
// These tests replay the existing Ozon source records, using a tracking
// parameter to exercise URL normalization separately from archive matching.
const oz = require("../lib/snapshot.json").filter(
  (p) => p.marketplace === "Ozon",
);
const original = require("../data/sources.json");
const src = (p) => p.productUrl + "?utm_source=local-test";
exports.oz = oz;
exports.handler =
  (log, account = { active: true, plan: "trial", requests_left: 100 }) =>
  async (target, opts) => {
    const url = new URL(target.url || target);
    if (url.href === "https://priceapi.ru/oauth/token") {
      const form = new URLSearchParams(opts.body);
      assert.equal(form.get("code"), "local-grant");
      assert.ok(form.get("code_verifier")?.length >= 43);
      assert.equal(form.get("resource"), "https://priceapi.ru/mcp");
      assert.ok(!form.has("client_secret"));
      return Response.json({
        token_type: "Bearer",
        expires_in: 3600,
        scope: "mcp",
        access_token: "local-bearer",
      });
    }
    assert.equal(url.href, "https://priceapi.ru/mcp");
    assert.equal(
      new Headers(opts.headers).get("authorization"),
      "Bearer local-bearer",
    );
    assert.equal(opts.redirect, "error");
    if (opts.method === "GET") return new Response(null, { status: 405 });
    const { method, params, id } = JSON.parse(opts.body);
    log.push({ method, name: params?.name });
    const reply = (result) => Response.json({ jsonrpc: "2.0", id, result });
    if (method === "initialize")
      return reply({
        protocolVersion: params.protocolVersion,
        serverInfo: { name: "offline", version: "1" },
        capabilities: { tools: {} },
      });
    if (method === "notifications/initialized")
      return new Response(null, { status: 202 });
    if (method === "tools/call" && params.name === "get_account")
      return reply({
        content: [{ type: "text", text: JSON.stringify(account) }],
      });
    if (method === "tools/call" && params.name === "get_details") {
      const p = oz.find((v) => src(v) === params.arguments.url);
      assert.ok(p);
      return reply({
        content: [],
        structuredContent: {
          url: p.productUrl,
          seller: p.seller,
          details: { image: original[p.id].photos[0] },
          cost: 1,
        },
      });
    }
    if (method === "tools/call" && params.name === "search_products") {
      if (
        params.arguments.site === "ozon.ru" &&
        params.arguments.query === "проверка фото"
      )
        return reply({
          content: [],
          structuredContent: {
            ...example,
            site: "ozon.ru",
            query: params.arguments.query,
            items: oz.map((p) => ({
              url: src(p),
              seller: p.seller,
              title: p.title,
            })),
            cost: 1,
          },
        });
      if (params.arguments.site === "ozon.ru")
        return new Response(null, { status: 503 });
      assert.equal(params.arguments.query, example.query);
      assert.equal(params.arguments.page, example.page);
      assert.equal(params.arguments.site, example.site);
      return reply({ content: [], structuredContent: example });
    }
    throw Error("Unexpected request in test");
  };
