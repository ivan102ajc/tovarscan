import { liveSearch } from '../lib/live-search';
import { liveCategory } from '../lib/live-category';
async function probe() {
  const checks = [];
  for (const [q,page] of [['Logitech MX Master 3S',1],['часы',1],['утюг',1],['iPhone 17 Pro',1],['наушники',1]] as const) {
    const r = await liveSearch('Яндекс Маркет', q, page);
    checks.push({ q, path: liveCategory(q)?.slug, page, state:r.state, reason:r.reason, items:r.items.length, title:r.items[0]?.title.slice(0,90), price:r.items[0]?.price, more:r.more });
  }
  console.log(JSON.stringify(checks));
}
void probe();
