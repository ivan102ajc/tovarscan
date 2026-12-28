import type { Product } from "./types";
// The public endpoint additionally checks this slug against its server-only section index.
export function isGuestLink(id: string, key: unknown): key is string {
  return (
    /^online-[a-f0-9]{32}$/.test(id) &&
    typeof key === "string" &&
    (/^wb-[1-9]\d{5,9}$/.test(key) ||
      /^(?!wb-)[a-z0-9][a-z0-9-]{0,79}$/.test(key))
  );
}
export function guestSource(p: Product) {
  const key = p.guestSource;
  if (!p.online || !isGuestLink(p.id, key)) return;
  if (key.startsWith("wb-"))
    return p.marketplace === "Wildberries" && key === `wb-${p.sourceId}`
      ? key
      : undefined;
  return p.marketplace === "Яндекс Маркет" ? key : undefined;
}
