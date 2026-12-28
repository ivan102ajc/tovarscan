import type { NextConfig } from "next";
import { realpathSync } from "node:fs";
import { relative } from "node:path";
// pnpm links the public dependency name to its package store. A serverless
// archive cannot contain both a symlink and regular entries nested below it.
const chromiumBin = relative(
  process.cwd(),
  realpathSync("node_modules/@sparticuz/chromium/bin"),
).replaceAll("\\", "/");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  serverExternalPackages: ["@sparticuz/chromium", "playwright-core"],
  outputFileTracingIncludes: {
    ...(process.env.TOVARSCAN_SESSION_KEY
      ? {}
      : { "/api/**/*": ["./.tovarscan/session.key"] }),
    "/api/live": [`./${chromiumBin}/**`],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
          },
          { key: "Referrer-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
