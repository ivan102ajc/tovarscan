import { liveSearch } from '../lib/live-search';
import { liveCategory } from '../lib/live-category';
async function probe(){
 const results=[];
 for(const q of ['Микронаушник Bluetooth','Микронаушник с микрофоном','айфон 17 про 256 гб','Шумомер Deli','Микронаушник магнитный Bluetooth','Logitech MX Master 3S']){
  const slug=liveCategory(q)?.slug;
  const res=await liveSearch('Яндекс Маркет',q,1);
  results.push({q,slug,state:res.state,reason:res.reason,scope:res.scope,more:res.more,resume:res.resume,count:res.items.length,titles:res.items.slice(0,2).map(p=>p.title.slice(0,98))});
 }
 console.log(JSON.stringify(results));
}
if(process.env.VERCEL_ENV==='preview')void probe();
