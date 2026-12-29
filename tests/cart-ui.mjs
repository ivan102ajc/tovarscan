// Run with a fresh browser, never the owner's marketplace session.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import binary from '@sparticuz/chromium';
const offers=JSON.parse(readFileSync('lib/snapshot.json','utf8'));
const pick=id=>offers.find(p=>p.id===id);
const a=pick('ym103203286317'), b=pick('oz205186622'), c=pick('wb423041093');
const result={widths:[],requests:0,errors:0};
const host=process.env.SITE||'http://127.0.0.1:3222';
const cloud=process.env.VERCEL_ENV==='preview';
if(cloud)binary.setGraphicsMode=false;
const browser=await chromium.launch(cloud?{executablePath:await binary.executablePath(),args:binary.args.filter(a=>!['--disable-web-security','--disable-site-isolation-trials','--single-process','--allow-running-insecure-content'].includes(a))}:{});
try {
 for(const width of [1440,390,320,1024]){
  const ctx=await browser.newContext({baseURL:host,viewport:{width,height:960},locale:'ru-RU',hasTouch:width<500});
  const p=await ctx.newPage();p.setDefaultTimeout(7500);
  p.on('pageerror',()=>result.errors++);
  await ctx.route('**/api/search*',r=>{result.requests++;return r.abort()});
  const go=async path=>{await p.goto(path,{waitUntil:'domcontentloaded'});await p.locator('header input[name=q]:enabled').waitFor();await p.evaluate(()=>document.fonts.ready)};
  const l=s=>p.locator(s), card=id=>l(`[data-offer="${id}"]`), row=id=>l(`[data-cart-item="${id}"]`);
  const nav=l('header a[href="/cart"]');
  const click=async locator=>width<500?locator.tap():locator.click();
  const shot=async label=>{if(cloud&&!process.env.SITE&&width>=390&&width!==1024)await p.screenshot({path:`checks/${label}-${width}.jpg`,type:'jpeg',quality:83,animations:'disabled'})};
  const fit=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=Math.min(innerWidth,visualViewport.width)+1),'overflow');
  const amount=async n=>p.waitForFunction(n=>{const el=document.querySelector('[data-cart-total]');return !!el && el.textContent.replace(/\s/g,'')===n+'₽'},String(n));
  const count=async n=>p.waitForFunction(n=>document.querySelector('header a[href="/cart"] b')?.textContent===String(n),n);
  result.stage='home';await go('/');await fit();
  result.entry=await nav.isVisible();result.mascot=await l('.promo [data-giraffe]').isVisible();
  result.add=await card(a.id).getByRole('button',{name:'В корзину',exact:true}).isVisible();
  assert.ok(result.entry && result.mascot && result.add,'missing_cart_or_giraffe');
  await p.waitForFunction(()=>[...document.querySelectorAll('.promo img')].every(i=>i.complete&&i.naturalWidth>0));
  await shot('home');
  result.stage='presentation';
  assert.ok(await p.evaluate(()=>{const art=document.querySelector('.promo [data-giraffe]').getBoundingClientRect(),t=document.querySelector('.promo h1').getBoundingClientRect();return art.width>100 && art.height>100 && art.left>=t.right-5}),'mascot_overlap');
  await click(p.getByRole('button',{name:'На своей волне',exact:true}));
  assert.equal(await l('.promo h1').innerText(),'На своей волне');await fit();
  result.stage='add';await click(card(a.id).getByRole('button',{name:'В корзину',exact:true}));await count(1);
  await click(card(b.id).locator('.product-title'));await l('.detail-content').waitFor();
  await click(l('.detail-content').getByRole('button',{name:'В корзину',exact:true}));await count(2);await fit();
  result.stage='basket';await click(nav);await p.waitForURL('**/cart');await amount(a.price+b.price);await fit();
  assert.equal(await row(a.id).locator('a[target="_blank"]').getAttribute('href'),a.productUrl);
  assert.equal(await row(b.id).locator('a[target="_blank"]').getAttribute('href'),b.productUrl);
  result.stage='quantity';await click(row(a.id).getByRole('button',{name:/Увеличить/}));await count(3);await amount(2*a.price+b.price);
  await p.reload();await amount(2*a.price+b.price);await count(3);await fit();
  assert.equal(await l('[data-cart-market]').count(),2);
  assert.ok((await l('[data-cart-market]').allTextContents()).some(t=>t.replace(/\s/g,'').includes(2*a.price+'₽')));
  await shot('bag');
  await click(row(a.id).getByRole('button',{name:/Уменьшить/}));await amount(a.price+b.price);
  result.stage='no_quote';await go('/product/'+c.id);await click(l('.detail-content').getByRole('button',{name:'В корзину',exact:true}));await count(3);await click(nav);await amount(a.price+b.price);
  await l('[data-cart-unknown]').waitFor();await fit();
  await p.evaluate(()=>document.documentElement.dataset.theme='black');await shot('night');
  result.stage='remove';for(const item of [a,b])await click(row(item.id).getByRole('button',{name:/Удалить/}));
  await count(1);await l('[data-cart-total]').filter({hasText:'На площадке'}).waitFor();
  await click(row(c.id).getByRole('button',{name:/Удалить/}));await p.getByText('Корзина пока пуста',{exact:true}).waitFor();await fit();
  await p.reload();await l('header input[name=q]:enabled').waitFor();assert.equal(await l('[data-cart-item]').count(),0);
  await shot('empty');result.widths.push(width);await ctx.close();
 }
 assert.equal(result.errors+result.requests,0);result.stage='passed';
}catch(e){result.failure=e.name;result.line=e.stack.match(/cart-ui.mjs:(\d+)/)?.[1];result.reason=e.message.match(/missing_cart_or_giraffe|overflow|mascot_overlap|^.*?Timeout|strict mode violation|intercepts pointer events/)?.[0]?.slice(0,55);process.exitCode=1}
finally{await browser.close();console.log(JSON.stringify(result))}
