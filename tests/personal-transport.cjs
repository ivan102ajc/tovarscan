// Isolated loopback process only. No off-site connections or actual credentials.
const raw = globalThis.fetch;
const handler = require("./mcp-fixture.cjs").handler([]);
if (
  process.env.TS_ONLY_OFFLINE !== "1" ||
  process.env.PRICEAPI_KEY ||
  process.env.PRICEAPI_ENABLED
)
  throw Error("Use an isolated test process");
globalThis.fetch = async (target, init) => {
  const u = new URL(target.url || target);
  if (["localhost", "127.0.0.1"].includes(u.hostname)) return raw(target, init);
  return handler(target, init);
};
