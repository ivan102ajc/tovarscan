// This deployment's session key is never embedded in page props or client JS.
import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync, renameSync, existsSync } from "node:fs";
const file = ".tovarscan/session.key";
if (process.argv.includes("--rotate") || !existsSync(file)) {
  mkdirSync(".tovarscan", { recursive: true, mode: 0o700 });
  const temp = file + "." + process.pid;
  writeFileSync(temp, randomBytes(32), { mode: 0o600, flag: "wx" });
  renameSync(temp, file);
}
