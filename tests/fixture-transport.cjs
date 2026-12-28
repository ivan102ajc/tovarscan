// Isolated test process only. No provider traffic: replay the published documentation example.
const raw = globalThis.fetch;
const example = require("./fixtures/search.json");
if (process.env.PRICEAPI_KEY !== "local-fixture-only")
  throw Error("Use an isolated test server with the fixture credential");
globalThis.fetch = async (target, options) => {
  const url = new URL(target.url || target);
  if (url.hostname === "127.0.0.1" || url.hostname === "localhost")
    return raw(target, options);
  if (
    url.href !== "https://priceapi.ru/v1/search" ||
    options?.method !== "POST"
  )
    throw Error("unexpected network in test");
  const body = JSON.parse(options.body);
  if (
    body.site === example.site &&
    body.page === example.page &&
    body.query === example.query
  )
    return Response.json(example);
  return new Response(null, { status: 503 });
};
