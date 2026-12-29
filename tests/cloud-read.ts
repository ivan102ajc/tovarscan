import {parseCategory,categoryUrl} from '../lib/public-catalog';
import {boundedText} from '../lib/live-search';
import {markets,marketplaceSearch} from '../lib/market-links';
async function main(){
 const rows=[];
 for(const m of markets.filter(name=>name!=='Яндекс Маркет'&&name!=='Wildberries')){
  const url=marketplaceSearch(m,'Logitech MX Master 3S');
  try{
   const res=await fetch(url,{headers:{'Accept-Language':'ru-RU,ru;q=0.9'},credentials:'omit',cache:'no-store',redirect:'manual',signal:AbortSignal.timeout(7000)});
   const loc=res.headers.get('location');const dest=loc?new URL(loc,url):undefined;
   const html=res.ok&&res.body?await boundedText(res.body,5000000):'';
   if(!res.ok)await res.body?.cancel();
   rows.push({m,status:res.status,same:dest?.origin===new URL(url).origin,path:dest?.pathname===new URL(url).pathname,query:dest?.searchParams.get('text')||dest?.searchParams.get('SearchText')?'yes':'no',check:/captcha|challenge|antibot|blocked|verification|access denied|проверка|подтвердите|робот|ddos|__ozon|botdefense|waf/i.test((loc||'')+html.slice(0,4500)),length:html.length,has:[/schema.org/i,/application\/ld\+json/i,/ItemList/i,/__INITIAL_STATE__/,/\/catalog\/details\//,/Logitech/i,/__AER_DATA__/].map(r=>r.test(html))});
  }catch{rows.push({m,error:true})}
 }
 for(const slug of ['knipex-87-01-250','kofemolka-ruchnaya-keramicheskaya','kofemolki-ruchnyye-keramicheskiye','nabor-tortsevykh-golovok-108-predmetov','krossovki-belyye-43','sony-wh-1000xm5','lego-technic','belaya-futbolka','apple-watch-ultra-2']){
  try{
   const res=await fetch(categoryUrl(slug),{credentials:'omit',cache:'no-store',redirect:'manual',signal:AbortSignal.timeout(7000)});
   const html=res.ok&&res.body?await boundedText(res.body,5000000):'';
   if(!res.ok)await res.body?.cancel();
   const items=parseCategory(html,'');
   rows.push({slug,status:res.status,count:items.length,first:items[0]?.title.slice(0,105),sample:items.slice(1,4).map(x=>x.title.slice(0,68)),challenge:/captcha|робот|проверка доступа|access denied/i.test((res.headers.get('location')||'')+(html.match(/<title[^>]*>[^<]+/i)?.[0]||''))});
   if(res.status===429||rows.at(-1)?.challenge)break;
  }catch{rows.push({slug,error:true})}
 }
 console.log(JSON.stringify(rows));
}
main();
