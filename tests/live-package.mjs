import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import assert from "node:assert/strict";
const trace = resolve(".next/server/app/api/live/route.js.nft.json");
const files = JSON.parse(readFileSync(trace, "utf8")).files.map((file) =>
  resolve(dirname(trace), file),
);
const links = files.filter((path) => lstatSync(path).isSymbolicLink());
assert.deepEqual(
  files.filter((path) => links.some((link) => path.startsWith(link + "/"))),
  [],
  "Архив не должен одновременно содержать ссылку и файлы внутри неё",
);
const bin = realpathSync("node_modules/@sparticuz/chromium/bin");
for (const name of [
  "al2023.tar.br",
  "fonts.tar.br",
  "swiftshader.tar.br",
  "chromium.br",
])
  assert.ok(files.includes(join(bin, name)), name);
console.log(
  "Гостевой поиск: архив браузера в реальном каталоге, нет конфликтов ссылок",
);
