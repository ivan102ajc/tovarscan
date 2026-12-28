// Production uses a stable, server-only secret. Never write it into a build artifact.
import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync, renameSync, existsSync } from "node:fs";
const file = ".tovarscan/session.key";
const secret = process.env.TOVARSCAN_SESSION_KEY;
if (secret !== undefined || process.env.VERCEL_ENV === "production") {
  if (!secret || !/^[a-f0-9]{64}$/i.test(secret))
    throw Error(
      "Configure a server-only TOVARSCAN_SESSION_KEY (32 bytes in hex)",
    );
} else if (process.argv.includes("--rotate") || !existsSync(file)) {
  mkdirSync(".tovarscan", { recursive: true, mode: 0o700 });
  const temp = file + "." + process.pid;
  writeFileSync(temp, randomBytes(32), { mode: 0o600, flag: "wx" });
  renameSync(temp, file);
}
