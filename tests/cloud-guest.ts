import { liveSearch } from '../lib/live-search';
import { liveCategory } from '../lib/live-category';
async function probe() {
  const checks = [];
  for (const [q,page] of [['Samsung Galaxy S25 Ultra',1],['ноутбук Asus',1],['Casio G-Shock',1],['AirPods Pro 2',1],['футболка',1],['кофемашина',1],['телефон',1],['PlayStation 5',1]] as const) {
    const r = await liveSearch('Яндекс Маркет', q, page);
    checks.push({ q, path: liveCategory(q)?.slug, page, state:r.state, reason:r.reason, items:r.items.length, title:r.items[0]?.title.slice(0,90), price:r.items[0]?.price, more:r.more });
  }
  console.log(JSON.stringify(checks));
}
void probe();
