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
    // Neither cloud runtime has a user-installed Playwright browser.
    if (
      process.platform === "linux" &&
      (process.env.VERCEL || process.env.ONREZA_ENV)
    ) {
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
      // Capture only the response body. Never render a page or wait for its
      // styles and other resources. Every redirect or challenge fails closed.
      let used = false;
      await session.send("Fetch.enable", {
        patterns: [
          { urlPattern: "*", requestStage: "Request" },
          { urlPattern: "*", requestStage: "Response" },
        ],
      });
      const document = new Promise<string>((resolve, reject) => {
        session.on("Fetch.requestPaused", (event) => {
          const {
            requestId,
            request,
            resourceType,
            responseStatusCode: code,
          } = event;
          async function handle() {
            if (
              request.url !== url ||
              request.method !== "GET" ||
              resourceType !== "Document" ||
              (!code && used)
            ) {
              await session.send("Fetch.failRequest", {
                requestId,
                errorReason: "BlockedByClient",
              });
              return;
            }
            if (!code) {
              used = true;
              await session.send("Fetch.continueRequest", { requestId });
              return;
            }
            if (
              code !== 200 ||
              !event.responseHeaders?.some(
                (h) =>
                  h.name.toLowerCase() === "content-type" &&
                  h.value.includes("text/html"),
              )
            )
              throw Error("Не получен документ");
            const { stream: handle } = await session.send(
              "Fetch.takeResponseBodyAsStream",
              { requestId },
            );
            const parts: Buffer[] = [];
            let total = 0;
            for (;;) {
              const part = await session.send("IO.read", {
                handle,
                size: 65536,
              });
              const bytes = Buffer.from(
                part.data,
                part.base64Encoded ? "base64" : "utf8",
              );
              total += bytes.length;
              if (total > 5000000) throw RangeError("Лимит размера");
              parts.push(bytes);
              if (part.eof) break;
            }
            resolve(Buffer.concat(parts).toString("utf8"));
          }
          void handle().catch(reject);
        });
      });
      const navigation = page
        .goto(url, { waitUntil: "commit", timeout: 11500 })
        .then(() => {
          throw Error("Не получен документ");
        });
      return await Promise.race([document, navigation]);
    } finally {
      await browser.close();
    }
  } finally {
    busy = false;
  }
}
