import bin from '@sparticuz/chromium';
import {chromium} from 'playwright-core';
if(process.env.VERCEL_ENV!=='preview')throw Error('preview only');
bin.setGraphicsMode=false;
const summary=[];
const origins=['https://tovarscan.vercel.app','https://tovarscan-tovarscan.onreza.app'];
const queries=['часы','Logitech MX Master 3S','термокружка Stanley','577312866'];
const args=bin.args.filter(a=>!['--disable-web-security','--disable-site-isolation-trials','--allow-running-insecure-content','--single-process'].includes(a));
const b=await chromium.launch({executablePath:await bin.executablePath(),args});
async function probe(host,q){
 const c=await b.newContext({viewport:{width:1280,height:840}});
 const row={host:origins.indexOf(host),q,metered:0,sites:{}};summary.push(row);
 let stage='open';
 try{
 const p=await c.newPage();p.setDefaultTimeout(15500);
 await c.route('**/api/search*',r=>{row.metered++;return r.abort()});
 await c.route('https://priceapi.ru/**',r=>r.abort());
 const pending=[],sellers=new Map();
 p.on('response',res=>{if(new URL(res.url()).pathname==='/api/live')pending.push((async()=>{
 const {marketplace:m,query}=res.request().postDataJSON();
 const v=await res.json();const items=v.items??[];
 row.sites[m]=[query===q?v.state:'wrong',v.reason||v.scope||'-',items.length,!!v.more];
 for(const a of items)sellers.set(a.id,a.productUrl);
 })().catch(()=>{row.invalid=true}))});
 await p.goto(host+'/',{waitUntil:'domcontentloaded'});
 stage='submit';await p.locator('header input[name=q]').fill(q);await p.getByRole('button',{name:'Найти',exact:true}).click();
 await p.waitForURL(u=>u.searchParams.get('q')===q);stage='results';
 await p.locator('[data-live-pending="0"]').waitFor({timeout:38000});await Promise.all(pending);
 Object.assign(row,await p.evaluate(async(q)=>{
 const a=[...document.querySelectorAll('.product-title')],imgs=[...document.querySelectorAll('article .product-image-wrap img')];
 const covers=imgs.filter(i=>i.getBoundingClientRect().top<innerHeight && i.getBoundingClientRect().bottom>0);
 const decode=async i=>{try{await Promise.race([i.decode(),new Promise((_,no)=>setTimeout(no,4500))]);return i.naturalWidth>0}catch{return false}};
 const visible=(await Promise.all(covers.map(decode))).filter(Boolean).length;
 for(const i of imgs)i.loading='eager';
 const decoded=(await Promise.all(imgs.map(decode))).filter(Boolean).length;
 const urls=a.map(n=>n.closest('a')||n.querySelector('a')).filter(Boolean).map(n=>new URL(n.href).pathname);
 const links=[...document.querySelectorAll('a[data-search-market],.source-pill a')];
 const matches=a.filter(n=>q==='часы'?/час(ы|ов|ики)|watch|хронометр/i.test(n.textContent):q==='577312866'||q.split(' ').every(s=>n.textContent.toLowerCase().includes(s.toLowerCase()))).length;
 return {unique:new Set(urls).size,matches,priced:[...document.querySelectorAll('article .price:not(.unquoted) strong')].filter(n=>/\d/.test(n.innerText)).length,visible,decoded,first:a[0]?.innerText.slice(0,70),links:links.filter(n=>decodeURIComponent(n.href.replaceAll('+',' ')).includes(q)).length};
 },q));
 if(q==='часы'){
 row.captions=await p.locator('.product-title').evaluateAll(as=>as.map(n=>n.textContent.slice(0,55)));
 if(row.unique){
  const first=p.locator('.product-title').first();const url=new URL(await first.getAttribute('href'),host);
  const id=await first.evaluate(a=>a.closest('[data-offer]')?.dataset.offer);
  if(url.origin===host && sellers.has(id)){
   const other=await b.newContext();
   try{await other.route('**/api/search*',r=>{row.metered++;return r.abort()});
    const detail=await other.newPage();detail.setDefaultTimeout(12500);
    await detail.goto(url.href,{waitUntil:'domcontentloaded'});
    const seller=await detail.locator('.detail-content a[target=_blank]').first().getAttribute('href');
    row.sameSeller=seller===sellers.get(id);
   }catch(e){row.detail=e.name}finally{await other.close()}
  }
 }
 stage='account';await p.locator('.access-entry').click();await p.locator('dialog[open]#connect').waitFor();
 row.login=await p.getByRole('button',{name:'Войти через PriceAPI'}).isVisible();
 const a=p.locator('dialog#connect a[href^="https://tovarscan.vercel.app/catalog"]');
 if(await a.count()){const u=new URL(await a.first().getAttribute('href'));row.handoff=u.searchParams.get('q')===q&&u.searchParams.get('sources')?.split(',').length===5&&u.hash==='#connect'}
 }
 }catch(e){row.error=stage+':'+e.name}finally{await c.close()}
}
try{for(const q of queries)for(const host of origins)await probe(host,q)}finally{await b.close()}
console.log(JSON.stringify(summary));
