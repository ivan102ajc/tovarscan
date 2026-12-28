export const runtime = "edge";
export const dynamic = "force-dynamic";

const targets = {
  wb: "https://search.wb.ru/exactmatch/ru/common/v9/search?appType=1&curr=rub&dest=-1257786&lang=ru&page=1&query=Logitech%20MX%20Master%203S&resultset=catalog&sort=popular&spp=30",
  ozon: "https://www.ozon.ru/search/?text=Logitech%20MX%20Master%203S",
  yandex: "https://market.yandex.ru/search?text=Logitech%20MX%20Master%203S",
  mega: "https://megamarket.ru/catalog/?q=Logitech%20MX%20Master%203S",
} as const;

export async function GET() {
  const headers = {
    "accept-language": "ru-RU,ru;q=0.9",
    accept: "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
    "user-agent": "Mozilla/5.0 (compatible; TovarScan/1.0)",
  };
  const rows = await Promise.all(
    Object.entries(targets).map(async ([name, url]) => {
      const started = Date.now();
      try {
        const response = await fetch(url, {
          headers,
          redirect: "manual",
          cache: "no-store",
          signal: AbortSignal.timeout(8000),
        });
        const body = await response.text();
        return {
          name,
          status: response.status,
          type: response.headers.get("content-type"),
          location: response.headers.get("location"),
          length: body.length,
          sample: body.slice(0, 80),
          ms: Date.now() - started,
        };
      } catch (error) {
        return {
          name,
          error: error instanceof Error ? error.name : "unknown",
          ms: Date.now() - started,
        };
      }
    }),
  );
  return Response.json(rows, { headers: { "Cache-Control": "no-store" } });
}
