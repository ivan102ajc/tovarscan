// Inclusive upper volume bounds, in basket order, from the public WB CDN
// https://cdn.wbbasket.ru/api/v3/upstreams → origin.mediabasket_route_map.
// Keep routing local so the first paint needs no extra discovery request.
const lastVolume = [
  143, 287, 431, 719, 1007, 1061, 1115, 1169, 1313, 1601, 1655, 1919, 2045,
  2189, 2405, 2621, 2837, 3053, 3269, 3485, 3701, 3917, 4133, 4349, 4565, 4877,
  5189, 5501, 5813, 6125, 6437, 6749, 7061, 7373, 7685, 7997, 8309, 8741, 9173,
  9605, 10373, 11141, 11909, 12677, 13445, 14213, 14981, 15749, 16517, 17285,
  18053, 18821, 19589, 20357, 21125, 21893, 22661, 23429, 24197, 24965, 25733,
  26501, 27269, 28037, 28805, 29573, 30341, 31109, 31877, 32645, 33413,
];
export const wbFrameLimit = 64;
export function wbPhoto(id: string, frame = 1) {
  if (!/^[1-9]\d{0,9}$/.test(id)) return;
  const n = Number(id),
    volume = Math.floor(n / 100000);
  const index = lastVolume.findIndex((max) => volume <= max);
  if (index < 0) return;
  const basket = String(index + 1).padStart(2, "0");
  return `https://basket-${basket}.wbbasket.ru/vol${volume}/part${Math.floor(n / 1000)}/${id}/images/big/${frame}.webp`;
}
