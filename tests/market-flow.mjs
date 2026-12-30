import bin from '@sparticuz/chromium';
import {chromium} from 'playwright-core';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
if(process.env.VERCEL_ENV!=='preview')throw Error('preview only');
for(const k of ['PRICEAPI_ENABLED','PRICEAPI_KEY','TOVARSCAN_SESSION_KEY','SITE'])delete process.env[k];
const result={sha:process.env.VERCEL_GIT_COMMIT_SHA,sites:[]};
mkdirSync('checks',{recursive:true});
const save=()=>writeFileSync('checks/checks.json',JSON.stringify(result));
bin.setGraphicsMode=false;
const args=bin.args.filter(a=>!['--disable-web-security','--disable-site-isolation-trials','--allow-running-insecure-content','--single-process'].includes(a));
const browser=await chromium.launch({executablePath:await bin.executablePath(),args});
const hosts=['https://tovarscan.vercel.app','https://tovarscan-tovarscan.onreza.app'];
const msg=e=>[e.name,e.stack?.match(/market-flow.mjs:(\d+)/)?.[1],e.message.match(/Timeout|net::[A-Z_]+|intercepts pointer events|strict mode violation|large_dom|over_budget|no_button|wrong_price|missing_rows|no_cards|overflow|lost_item|no_match|all_hidden|no_images|cannot_select|not_ready/)?.[0]];
async function probe(host,width){
 const r={host:hosts.indexOf(host),width,metered:0,errors:[],bad:[],live:{},fails:[]};result.sites.push(r);
 const ctx=await browser.newContext({baseURL:host,locale:'ru-RU',viewport:{width,height:width<500?844:900},hasTouch:width<500});
 const p=await ctx.newPage();p.setDefaultTimeout(10500);
 await ctx.route('**/api/search*',x=>{r.metered++;return x.abort()});await ctx.route('https://priceapi.ru/**',x=>x.abort());
 let stage='start';const works=[],urls=new Map();
 p.on('pageerror',e=>r.errors.push([stage,e.name,e.message.match(/Minified React error #\d+|Loading chunk|Maximum update depth|Cannot read|Unexpected token/)?.[0]]));
 p.on('response',x=>{const u=new URL(x.url());if(u.origin!==host)return;
  if(x.status()>=400&&r.bad.length<10)r.bad.push([stage,x.request().resourceType(),x.status()]);
  if(u.pathname==='/api/live')works.push((async()=>{const {marketplace:m,query}=x.request().postDataJSON(); const a=await x.json();const items=a.items||[];r.live[m]=[a.state,a.reason||a.scope,items.length,!!a.more];for(const y of items)urls.set(y.id,y.productUrl)})().catch(()=>{r.invalid=true}));
 });
 const l=s=>p.locator(s), tap=el=>width<500?el.tap():el.click(),nav=l('header a[href="/cart"]'), input=l('header input[name=q]:enabled');
 const visit=async path=>{const start=Date.now();const doc=await p.goto(path,{waitUntil:'domcontentloaded',timeout:33000});const a=r[stage]={status:doc.status()};await input.waitFor();a.ms=Date.now()-start;await p.evaluate(()=>document.fonts.ready);Object.assign(a,await p.evaluate(()=>({bytes:performance.getEntriesByType('navigation')[0]?.decodedBodySize,dom:document.querySelectorAll('*').length,title:document.querySelector('h1')?.innerText.slice(0,30),cart:!!document.querySelector('header a[href="/cart"]')})));return a};
 const fit=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow');
 const stats=async()=>p.evaluate(async()=>{
  const all=Array.from(document.querySelectorAll('article[data-offer]')),pics=all.slice(0,6).map(t=>t.querySelector('.product-image-wrap img')).filter(Boolean);
  const decoded=await Promise.all(pics.map(async x=>{try{await Promise.race([x.decode(),new Promise((_,no)=>setTimeout(no,4000))]);return x.naturalWidth>0}catch{return false}}));
  const y=k=>Math.round(document.querySelector(k)?.getBoundingClientRect().top);
  return {cards:all.length,distinct:new Set(all.map(x=>x.dataset.offer)).size,priced:all.filter(x=>/\d/.test(x.querySelector('.price:not(.unquoted) strong')?.innerText||'')).length,buy:all.filter(x=>x.querySelector('.add-bag:enabled')).length,photos:[decoded.filter(Boolean).length,pics.length],match:all.filter(x=>/час(ы|ов|ики)|watch|хронометр/i.test(x.querySelector('.product-title')?.innerText||'')).length,first:y('.product-card'),price:y('.product-card .price'),action:y('.product-card .add-bag'),overflow:document.documentElement.scrollWidth-innerWidth,more:!!document.querySelector('button.show-more')};
 });
 async function attempt(name,fn){stage=name;try{await fn()}catch(e){r.fails.push([stage,...msg(e)])}save()}
 async function add(name){const card=l('article[data-offer]').filter({has:l('.price:not(.unquoted) strong')}).filter({has:l('button.add-bag:enabled')}).first();await card.waitFor();const id=await card.getAttribute('data-offer');const price=(await card.locator('.price strong').innerText()).replace(/\s/g,'');await tap(card.locator('button.add-bag'));await card.locator('a.add-bag').waitFor();await tap(nav);await p.waitForURL('**/cart');const row=l(`[data-cart-item="${id}"]`);await row.waitFor();await l('[data-cart-total]').waitFor();await fit();const sum=async()=> (await l('[data-cart-total]').innerText()).replace(/\s/g,'');assert.equal(await sum(),price,'wrong_price');if(urls.has(id))assert.equal(await row.locator('a[target="_blank"]').getAttribute('href'),urls.get(id),'lost_item');await p.reload({waitUntil:'domcontentloaded'});await row.waitFor();await l('[data-cart-total]').waitFor();assert.equal(await sum(),price,'wrong_price');await tap(row.getByRole('button',{name:/Удалить/}));await p.getByText('Корзина пока пуста',{exact:true}).waitFor();r[name]=true;}
 try{
 await attempt('catalog',async()=>{const a=await visit('/catalog?q=');await l('[data-offer]').first().waitFor();Object.assign(a,await stats());await fit();assert.ok(a.cards>0,'no_cards');assert.ok(a.cards<=36,'large_dom');assert.ok(a.bytes<1500000,'over_budget');});
 await attempt('catalogCart',async()=>{if(!r.catalog?.cards)return;await add('catalogItem')});
 await attempt('home',async()=>{const a=await visit('/');Object.assign(a,await stats());await fit();assert.ok(await nav.isVisible(),'no_button');});
 await attempt('search',async()=>{const q='часы';await input.fill(q);await tap(p.getByRole('button',{name:'Найти',exact:true}));await p.waitForURL(u=>u.searchParams.get('q')===q);await l('[data-live-pending="0"]').waitFor({timeout:42000});await Promise.all(works);r.watch=await stats();await fit();assert.ok(r.watch.match,'no_match');});
 await attempt('searchCart',async()=>{if(r.watch?.priced){await add('liveItem')}else r.noLivePrice=true});
 await attempt('size',async()=>{await visit('/product/wb125897525');const btn=l('.detail-content .add-bag');await btn.waitFor();r.sizeButton=await btn.isEnabled();assert.ok(r.sizeButton,'cannot_select');await tap(btn);const pick=l('.size-options button').first();assert.ok(await pick.evaluate(e=>{const b=e.getBoundingClientRect();return b.top>0&&b.bottom<innerHeight&&e===document.activeElement}),'cannot_select');await tap(pick);await tap(l('.detail-content button.add-bag'));await l('.detail-content a.add-bag').waitFor();r.sizeOK=true;});
 }finally{await ctx.close();save()}
}
try{for(const width of [390,1366])await Promise.all(hosts.map(host=>probe(host,width)))}finally{await browser.close();save()}
