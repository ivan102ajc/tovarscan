import { marketplaceSearch } from "./market-links";
import type { SourcePage } from "./priceapi";
import type { Marketplace } from "./types";
import { categoryUrl, parseCategory } from "./public-catalog";
import { liveCategory } from "./live-category";
import { fetchWb } from "./wb-guest";
import {
  pageOf,
  unavailable,
  parseAli,
  parseWildberries,
  parseList,
} from "./public-offers";
import { readAliDocument } from "./public-document";
export const maxPage = 10;
// On ONREZA use the same bounded, anonymous HTTP reader as the other sources.
const useAliBrowser = !process.env.ONREZA_ENV;
export async function boundedText(
  body: ReadableStream<Uint8Array>,
  limit: number,
) {
  const reader = body.getReader(),
    decoder = new TextDecoder();
  let raw = "",
    size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw RangeError("Размер ответа");
    }
    raw += decoder.decode(value, { stream: true });
  }
  return raw + decoder.decode();
}
async function request(
  m: Marketplace,
  q: string,
  page: number,
  get: typeof fetch,
  document: (url: string) => Promise<string>,
  section: ReturnType<typeof liveCategory>,
): Promise<SourcePage | "missing-shelf"> {
  let url = section
    ? categoryUrl(section.slug) + (page > 1 ? `?page=${page}` : "")
    : marketplaceSearch(m, q) + (page > 1 ? `&page=${page}` : "");
  if (m === "AliExpress Россия" && useAliBrowser)
    return parseAli(await document(url), q, page);
  if (m === "Wildberries") {
    const id = q.match(
      /^(?:(?:wb|вб|wildberries|артикул)\s*[:№-]?\s*)?([1-9]\d{5,9})$/i,
    )?.[1];
    if (id && page === 1) {
      const items = await fetchWb(id);
      if (items.length)
        return pageOf(items.map((p) => ({ ...p, guestSource: `wb-${id}` })));
    }
    url =
      "https://search.wb.ru/exactmatch/ru/common/v9/search?" +
      new URLSearchParams({
        appType: "1",
        curr: "rub",
        dest: "-1257786",
        lang: "ru",
        page: String(page),
        query: q,
        resultset: "catalog",
        sort: "popular",
        spp: "30",
      });
  }
  const res = await get(url, {
    method: "GET",
    redirect: "manual",
    cache: "no-store",
    credentials: "omit",
    headers: section ? undefined : { "Accept-Language": "ru-RU,ru;q=0.9" },
    signal: AbortSignal.timeout(9000),
  });
  const type = m === "Wildberries" ? "application/json" : "text/html";
  if (
    !res.ok ||
    !res.body ||
    !res.headers.get("content-type")?.includes(type)
  ) {
    await res.body?.cancel();
    if (res.status >= 300 && res.status < 400) {
      const dest = res.headers.get("location") || "";
      return unavailable(
        /captcha|showcaptcha/i.test(dest) ? "challenge" : "redirect",
      );
    }
    if ([401, 403, 429, 498].includes(res.status)) return unavailable("denied");
    return unavailable(res.ok ? "unrecognized" : "upstream");
  }
  const html = await boundedText(res.body, 5000000);
  if (m === "Wildberries") return parseWildberries(html, page);
  if (
    /<title[^>]*>[^<]*(?:captcha|робот|проверка доступа|access denied|just a moment)/i.test(
      html,
    )
  )
    return unavailable("challenge");
  if (m === "AliExpress Россия") return parseAli(html, q, page);
  if (m === "Яндекс Маркет") {
    const pagination = html.match(
      /"itemsPerPage":\d+,"pageCount":(\d+),"hasNextPage":(true|false),"page":(\d+)/,
    );
    if (pagination ? Number(pagination[3]) !== page : page !== 1)
      return unavailable();
    const offers = parseCategory(html, section?.category ?? "");
    if (section && !offers.length && !pagination && page === 1 &&
        /<title[^>]*>\s*Яндекс\s+Маркет\s*<\/title>/iu.test(html) &&
        !/showcaptcha|smartcaptcha|captcha-container|checking your browser/i.test(html)) {
      return "missing-shelf";
    }
    if (section && offers.length) {
      return {
        scope: "category",
        state: "ok",
        items: offers.filter(section.matches),
        more: pagination?.[2] === "true",
      };
    }
    return pageOf(
      offers,
      pagination?.[2] === "true",
      pagination?.[1] === "0" &&
        pagination[2] === "false" &&
        html.includes('"totalOffers":0'),
    );
  }
  return parseList(m, html);
}
// Some stores echo the query but send other model numbers in the same feed.
// Keep general searches broad. Do not remove a product resolved by WB article.
export function filterDirect(q: string, data: SourcePage): SourcePage {
  if (data.state !== "ok" || !data.items.length || !/[a-z]/i.test(q) || !/\d/.test(q))
    return data;
  const model = liveCategory(q);
  if (!model) return data;
  return {
    ...data,
    items: data.items.filter(p => p.guestSource?.startsWith("wb-") || model.matches(p)),
  };
}
// Requests do not share cookies, quota, results or fallback data with PriceAPI.
export async function liveSearch(
  m: Marketplace,
  q: string,
  page: number,
  get = fetch,
  document = readAliDocument,
  resume?: SourcePage["resume"],
): Promise<SourcePage> {
  try {
    const started = Date.now();
    const section = m === "Яндекс Маркет" ? liveCategory(q) : undefined;
    let cursor = page;
    // Continue the same listing. The browser never supplies a URL or a slug.
    if (resume && (page <= 1 || !section ||
      (resume === "general" ? !section.alternate : resume !== "text" || (!!section.alternate && !section.freeText))))
      return unavailable();
    const read = () => {
      const target = resume === "text" ? undefined
        : resume === "general" && section?.alternate
          ? { ...section, slug: section.alternate } : section;
      return request(m, q, cursor, get, document, target);
    };
    let data = await read();
    // Only a recognized missing shelf permits a fallback, never a denial.
    if (data === "missing-shelf" && section && !resume) {
      resume = section.alternate ? "general" : "text";
      data = await read();
      if (data === "missing-shelf" && resume === "general" && section.freeText && Date.now() - started < 12000) {
        resume = "text";
        data = await read();
      }
    }
    if (data === "missing-shelf") return unavailable();
    if (resume === "text" && section) data.items = data.items.filter(section.matches);
    if (m !== "Яндекс Маркет") data = filterDirect(q, data);
    // A public category is paged before applying e.g. colour, material or size.
    // Only advance after a real, parsed page, never after denial or challenge.
    while (
      !resume && section?.broad && data.scope === "category" && data.state === "ok" &&
      !data.items.length && data.more && cursor < maxPage &&
      cursor < page + 2 && Date.now() - started < 7800
    ) {
      cursor++;
      data = await read();
      if (data === "missing-shelf") return unavailable();
    }
    const more = data.more && cursor < maxPage;
    return { ...data, more, ...(more && resume ? { resume } : {}),
      ...(more && cursor !== page ? {nextPage: cursor + 1} : {}) };
  } catch (e) {
    if (e instanceof RangeError) return unavailable("oversize");
    if (e instanceof Error) {
      if (e.name === "TimeoutError" || e.name === "AbortError")
        return unavailable("timeout");
      if (e.message === "Недоступно") return unavailable("busy");
      if (e.message === "Не получен документ") return unavailable("upstream");
      if (e.message.includes("ERR_BLOCKED_BY_CLIENT"))
        return unavailable("redirect");
      if (e instanceof SyntaxError) return unavailable("unrecognized");
      if (
        m === "AliExpress Россия" &&
        useAliBrowser &&
        !e.message.includes("page.goto")
      )
        return unavailable("browser");
    }
    return unavailable("network");
  }
}
