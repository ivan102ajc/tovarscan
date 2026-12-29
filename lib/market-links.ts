import type { Marketplace } from "./types";

// Only product URLs may become offers. Search links are rendered separately.
const targets: Record<Marketplace, [string, string, RegExp]> = {
  Wildberries: [
    "wildberries.ru",
    "https://www.wildberries.ru/catalog/0/search.aspx?search=",
    /^\/catalog\/(\d+)\/detail\.aspx\/?$/i,
  ],
  Ozon: [
    "ozon.ru",
    "https://www.ozon.ru/search/?text=",
    /^\/product\/(?:[^/]+-)?(\d+)\/?$/i,
  ],
  "Яндекс Маркет": [
    "market.yandex.ru",
    "https://market.yandex.ru/search?text=",
    /^\/(?:card|product--[^/]+|product)(?:\/[^/]+)?\/(\d+)\/?$/i,
  ],
  Мегамаркет: [
    "megamarket.ru",
    "https://megamarket.ru/catalog/?q=",
    /^\/catalog\/details\/(?:[^/]+-)?(\d+(?:_\d+)?)\/?$/i,
  ],
  "AliExpress Россия": [
    "aliexpress.ru",
    "https://aliexpress.ru/wholesale?SearchText=",
    /^\/item\/((?:\d+_)?\d+)\.html\/?$/i,
  ],
};
export const markets = Object.keys(targets) as Marketplace[];
export const siteFor = (m: Marketplace) => targets[m][0];
export const marketplaceSearch = (m: Marketplace, q: string) =>
  targets[m][1] +
  new URLSearchParams({ q }).toString().slice(2).replaceAll("+", "%20");
export function productNumber(m: Marketplace, address: unknown) {
  if (
    !Object.hasOwn(targets, m) ||
    typeof address !== "string" ||
    address.length > 2000 ||
    !address.startsWith("https://") ||
    /[\s\\]/.test(address)
  )
    return;
  try {
    const u = new URL(address),
      [host, , pattern] = targets[m];
    if (
      u.username ||
      u.password ||
      u.port ||
      (u.hostname !== host && u.hostname !== "www." + host)
    )
      return;
    return pattern.exec(u.pathname)?.[1];
  } catch {
    return;
  }
}
// Treat pasted addresses as input, never as fetch destinations. Only the search
// phrase or a verified WB number may reach history, links and the search API.
export function searchEntry(input: string, selected: Marketplace[]) {
  const value = input.trim();
  const plain = (s: string) => s.length <= 160 &&
    !/[\u0000-\u001f\u007f]|:\/\/|\S@\S|(?:^|\s)(?:https?:|javascript:|data:|file:|mailto:|\/\/|www\.|[\w.-]+\.[a-z]{2,}\/)/i.test(s);
  if (plain(value)) return { query: value, sources: selected, fromLink: false };
  if (value.length > 2000 || !/^https:\/\/[^/]+\//.test(value) || /[\s\\]/.test(value))
    return null;
  const id = productNumber("Wildberries", value);
  if (id && /^[1-9]\d{5,9}$/.test(id) && selected.includes("Wildberries"))
    return { query: id, sources: ["Wildberries"] as Marketplace[], fromLink: true };
  try {
    const u = new URL(value);
    if (u.username || u.password || u.port) return null;
    for (const m of markets) {
      const [host, base] = targets[m];
      if (u.hostname !== host && u.hostname !== "www." + host) continue;
      const target = new URL(base);
      if (u.pathname.replace(/\/$/, "") !== target.pathname.replace(/\/$/, ""))
        return null;
      const key = target.searchParams.keys().next().value;
      if (!key) return null;
      const values = u.searchParams.getAll(key);
      const query = values[0]?.trim();
      if (values.length === 1 && query && plain(query))
        return { query, sources: selected, fromLink: true };
    }
  } catch { return null; }
  return null;
}
export const invalidEntry = "Введите название до 160 символов или ссылку на поиск. Для ссылки на товар WB выберите Wildberries.";
const imageHosts: Record<Marketplace, string[]> = {
  Wildberries: ["wbbasket.ru", "wb.ru"],
  Ozon: ["ozone.ru"],
  "Яндекс Маркет": ["avatars.mds.yandex.net", "avatars.mds.yandex.ru"],
  Мегамаркет: ["sbermegamarket.ru", "megamarket.ru"],
  "AliExpress Россия": ["alicdn.com", "aliexpress-media.com"],
};
export function isPhoto(
  m: Marketplace,
  sourceId: string,
  address: unknown,
): address is string {
  if (
    typeof address !== "string" ||
    address.length > 2048 ||
    !address.startsWith("https://")
  )
    return false;
  try {
    const u = new URL(address);
    return (
      !u.username &&
      !u.password &&
      !u.port &&
      (imageHosts[m].some(
        (host) => u.hostname === host || u.hostname.endsWith("." + host),
      ) ||
        (m === "AliExpress Россия" &&
          u.hostname === "st.aestatic.net" &&
          /^\/items-img-\d+\//.test(u.pathname))) &&
      (m !== "Wildberries" || u.pathname.includes("/" + sourceId + "/images/"))
    );
  } catch {
    return false;
  }
}
