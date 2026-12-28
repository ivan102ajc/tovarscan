// Anonymous, read-only navigation. Only the exact public search document may
// load: no redirects, scripts, subresources, profiles, downloads or app secrets.
import type { LaunchOptions } from "playwright-core";
let extracting: Promise<string> | undefined;
let busy = false;
export async function readAliDocument(url: string) {
  const u = new URL(url);
  if (
    busy ||
    u.origin !== "https://aliexpress.ru" ||
    u.pathname !== "/wholesale" ||
    u.username ||
    u.password
  )
    throw Error("Недоступно");
  busy = true;
  try {
    const { chromium } = await import("playwright-core");
    const options: LaunchOptions = {
      headless: true,
      timeout: 6500,
      env: {
        LANG: "ru_RU.UTF-8",
        HOME: process.env.TMPDIR || "/tmp",
        TMPDIR: process.env.TMPDIR || "/tmp",
      },
    };
    if (process.platform === "linux" && process.env.VERCEL) {
      const server = (await import("@sparticuz/chromium")).default;
      server.setGraphicsMode = false;
      extracting ??= server.executablePath().catch((e) => {
        extracting = undefined;
        throw e;
      });
      options.executablePath = await extracting;
      options.args = server.args.filter(
        (arg) =>
          ![
            "--disable-web-security",
            "--disable-site-isolation-trials",
            "--allow-running-insecure-content",
          ].includes(arg),
      );
      for (const name of ["LD_LIBRARY_PATH", "FONTCONFIG_PATH"])
        if (process.env[name]) options.env![name] = process.env[name]!;
    }
    const browser = await chromium.launch(options);
    try {
      const context = await browser.newContext({
        javaScriptEnabled: false,
        serviceWorkers: "block",
        acceptDownloads: false,
        locale: "ru-RU",
      });
      const page = await context.newPage();
      const session = await context.newCDPSession(page);
      let used = false,
        bytes = 0;
      await session.send("Network.enable");
      session.on("Network.dataReceived", ({ dataLength }) => {
        bytes += dataLength;
        if (bytes > 5000000) void page.close().catch(() => {});
      });
      await session.send("Fetch.enable", { patterns: [{ urlPattern: "*" }] });
      session.on(
        "Fetch.requestPaused",
        ({ requestId, request, resourceType }) => {
          const allowed =
            !used &&
            request.url === url &&
            request.method === "GET" &&
            resourceType === "Document";
          if (allowed) used = true;
          void (
            allowed
              ? session.send("Fetch.continueRequest", { requestId })
              : session.send("Fetch.failRequest", {
                  requestId,
                  errorReason: "BlockedByClient",
                })
          ).catch(() => {});
        },
      );
      const response = await page.goto(url, {
        waitUntil: "domcontentloaded",
        timeout: 11500,
      });
      if (
        !response?.ok() ||
        response.url() !== url ||
        !response.headers()["content-type"]?.includes("text/html")
      )
        throw Error("Не получен документ");
      const body = await response.body();
      if (body.length > 5000000) throw RangeError("Лимит размера");
      return body.toString("utf8");
    } finally {
      await browser.close();
    }
  } finally {
    busy = false;
  }
}
