import { liveSearch } from '../lib/live-search';
import { liveCategory } from '../lib/live-category';
async function probe(){
 const result=[];
 for(const q of ['Knipex 87 01 250','кофемолка ручная керамическая','набор торцевых головок 108 предметов','Apple Watch Ultra 2','Sony WH-1000XM5','айфон 17 про','кроссовки белые 43','LEGO Technic','Logitech MX Master 3S','Samsung Galaxy S25 Ultra','PlayStation 5','плед мягкий','Кофемашина', 'AirPods Pro 2']){
  const r=await liveSearch('Яндекс Маркет',q,1);
  const p=r.items[0];
  result.push([q,liveCategory(q)?.slug,r.state,r.reason,r.items.length,p?.title.slice(0,83),p?.price,p?.images.length,r.more,r.nextPage]);
  if(r.reason==='denied')break;
 }
 console.log(JSON.stringify(result));
}
probe();
