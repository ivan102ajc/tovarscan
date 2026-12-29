import {parseCategory,categoryUrl} from '../lib/public-catalog';
import {boundedText} from '../lib/live-search';
async function main(){
 const rows=[];
 for(const source of ['https://www.wildberries.ru/catalog/elektronika/tags/naushniki-sony-wh-1000xm5','https://www.ozon.ru/category/naushniki-sony-1000xm5/','https://aliexpress.ru/wholesale?SearchText=Sony%20WH-1000XM5','kofemolki-ruchnyye','krossovki-belyye','krossovki-43-razmera','nabory-golovok-108-predmetov','umnyye-chasy-apple-watch-ultra-2','konstruktory-lego-technic','naushniki-sony-wh-1000xm5','naushniki-sony-wh1000xm5','smartfony-17-pro','smartfony-iphone-17-pro','igrovyye-pristavki-playstation-5','playstation-5','krossovki-nike-air-force-1']){
  const url=source.startsWith('https:')?source:categoryUrl(source);
  try{
   const res=await fetch(url,{credentials:'omit',cache:'no-store',redirect:'manual',signal:AbortSignal.timeout(6000)});
   const loc=res.headers.get('location');const dest=loc?new URL(loc,url):undefined;
   const html=res.ok&&res.body?await boundedText(res.body,5000000):'';
   if(!res.ok)await res.body?.cancel();
   const title=html.match(/<title[^>]*>([^<]+)/i)?.[1];
   const check=/captcha|challenge|antibot|blocked|verification|access denied|проверка|подтвердите|робот|ddos|botdefense|waf/i.test((loc||'')+(title||''));
   if(source.startsWith('https:')){
    rows.push({src:new URL(source).hostname,status:res.status,dest:dest?.hostname,samePath:dest?.pathname===new URL(url).pathname,check,length:html.length,has:[/schema.org/i,/application\/ld\+json/i,/ItemList/i,/\/detail.aspx/i,/\/product\//i,/Sony/i,/__AER_DATA__/].map(r=>r.test(html))});
   }else{
    const items=parseCategory(html,'');
    rows.push({source,status:res.status,title:title?.slice(0,55),count:items.length,first:items[0]?.title.slice(0,82),check,empty:/ничего не наш|не найден|нет такой страницы/i.test(html.slice(0,9000))});
    if(res.status===429||check)break;
   }
  }catch{rows.push({source,error:true})}
 }
 console.log(JSON.stringify(rows));
}
main();
