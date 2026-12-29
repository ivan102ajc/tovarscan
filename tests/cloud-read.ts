import { liveSearch } from '../lib/live-search';
import { liveCategory } from '../lib/live-category';
async function probe(){
 const result=[];
 for(const q of ['кофемолка ручная керамическая','Apple Watch Ultra 2','айфон 17 про','плед мягкий','мягкий плед','шуруповерт аккумуляторный','часы']){
  const r=await liveSearch('Яндекс Маркет',q,1);
  const p=r.items[0];
  result.push([q,liveCategory(q)?.slug,r.state,r.reason,r.items.length,p?.title.slice(0,83),p?.price,p?.images.length,r.more,r.nextPage]);
  if(r.reason==='denied')break;
 }
 console.log(JSON.stringify(result));
}
probe();
