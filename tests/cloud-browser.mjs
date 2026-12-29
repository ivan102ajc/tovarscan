import { chromium } from 'playwright-core';
import binary from '@sparticuz/chromium';
const result = [];
async function verify() {
  binary.setGraphicsMode = false;
  const browser = await chromium.launch({
    executablePath: await binary.executablePath(),
    args: binary.args.filter(x => !['--disable-web-security','--disable-site-isolation-trials','--allow-running-insecure-content'].includes(x)),
    env: { HOME: '/tmp', TMPDIR: '/tmp', LANG: 'ru_RU.UTF-8', LD_LIBRARY_PATH:process.env.LD_LIBRARY_PATH || '', FONTCONFIG_PATH:process.env.FONTCONFIG_PATH || '' },
    timeout:10000,
  });
  try {
    const originCold = 'http://127.0.0.1:3919';
    const cold=await browser.newContext({serviceWorkers:'block'});
    await cold.route('**/*',r=>new URL(r.request().url()).origin===originCold && ['document','stylesheet'].includes(r.request().resourceType())?r.continue():r.abort());
    for (const path of ['/', '/catalog']) {
      const page = await cold.newPage();
      await page.goto(originCold+path,{waitUntil:'domcontentloaded'});
      const fields=await page.locator('form input[name=q]').evaluateAll(inputs=>inputs.map(field=>{
        field.value='https://www.wildberries.ru/catalog/577312866/detail.aspx?utm_source=privateCheck';
        return [field.getAttribute('aria-label'), field.disabled, !String(new FormData(field.form).get('q')).includes('privateCheck'),!!field.form.querySelector('button[type=submit]:disabled,button:not([type]):disabled')];
      }));
      result.push({path,fields,protected:fields.length>=(path==='/'?1:2)&&fields.every(([,disabled,clean,guard])=>disabled&&clean&&guard)});
      await page.close();
    }
    await cold.close();
    for (const host of ['127.0.0.1:3919']) for (const query of ['Logitech MX Master 3S','577312866']) {
      const origin = 'http://'+host;
      const report = {host,query,live:[],paid:0,stage:'open'};
      const byId=new Map();
      result.push(report);
      const context = await browser.newContext({locale:'ru-RU',viewport:{width:390,height:844},serviceWorkers:'block'});
      const page = await context.newPage();
      page.setDefaultTimeout(11000);
      await context.route('**/*', async r => {
        const u = new URL(r.request().url());
        if (u.href.includes('privateCheck')||r.request().postData()?.includes('privateCheck')) {report.leak=true;return r.abort()}
        if (u.pathname === '/api/search' || u.hostname.endsWith('priceapi.ru')) {report.paid++; return r.abort()}
        if (u.origin === origin || (r.request().resourceType()==='image' && u.protocol==='https:' && /(?:^|\.)(avatars\.mds\.yandex\.(net|ru)|alicdn\.com|aliexpress-media\.com|st\.aestatic\.net|wbbasket\.ru|wb\.ru)$/.test(u.hostname))) return r.continue();
        return r.abort();
      });
      page.on('response', async res => {
        if (res.url().endsWith('/api/live')) {
          const info = res.request().postDataJSON();
          const data = await res.json().catch(() => ({}));
          for (const p of data.items||[]) byId.set(p.id,p.productUrl);
          report.live.push([info.marketplace, info.page, data.state, data.reason, data.items?.length,data.items?.[0]?.title?.slice(0,95),data.items?.[0]?.images?.length]);
        }
      });
      try {
        await page.goto(origin+'/', {waitUntil:'domcontentloaded'});
        report.stage='submit';
        const field=page.locator('input[aria-label="Поиск товаров"]');
        await field.fill(query==='577312866' ? 'https://www.wildberries.ru/catalog/577312866/detail.aspx?utm_source=privateCheck' : query.startsWith('Logitech') ? 'https://www.ozon.ru/search/?text='+encodeURIComponent(query)+'&utm_source=privateCheck' : query);
        await field.press('Enter');
        report.stage='offers';
        await page.locator('[data-live-pending="0"]').waitFor({timeout:30000});
        report.queryClean=new URL(page.url()).searchParams.get('q')===query && !await page.evaluate(()=>JSON.stringify(localStorage).includes('privateCheck'));
        report.full=await page.locator('[data-full-search]').evaluateAll((as,q)=>as.some(a=>new URL(a.href).searchParams.get('text')===q),query);
        const cards=page.locator('.product-title');
        report.count=await cards.count();
        report.direct=await page.locator('.source-pill a:visible').evaluateAll((as,q)=>as.filter(a=>[...new URL(a.href).searchParams.values()].includes(q)).length,query);
        report.named=await page.locator('.source-pill a:visible').evaluateAll(as=>as.filter(a=>a.innerText.includes(a.getAttribute('aria-label').replace('Открыть поиск на ',''))).length);
        report.signin=await page.locator('dialog[open],input[type=password]:visible').count();
        report.onlyLive=await cards.evaluateAll(links=>links.every(a=>a.getAttribute('href')?.startsWith('/product/online-')));
        report.overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
        if(!report.count) continue;
        report.title=(await cards.first().innerText()).slice(0,100);
        report.stage='cover';
        report.cover=await page.locator('.product-image-wrap img').first().evaluate(async el=>{await el.decode();return el.naturalWidth});
        const href=await cards.first().getAttribute('href');
        if (!href || !href.startsWith('/product/online-')) continue;
        report.stage='open-detail';
        const other=await browser.newPage({locale:'ru-RU',serviceWorkers:'block'});
        await other.route('**/*', r=>{const u=new URL(r.request().url());if (u.pathname==='/api/search'||u.hostname.endsWith('priceapi.ru')){report.paid++;return r.abort()}return u.origin===origin || u.hostname==='avatars.mds.yandex.net'?r.continue():r.abort()});
        await other.goto(origin+href,{waitUntil:'domcontentloaded',timeout:15000});
        await other.locator('h1').filter({hasText:report.title.slice(0,30)}).waitFor({timeout:12000});
        const source=byId.get(new URL(href,origin).pathname.split('/').pop());
        report.detail=!!source && await other.locator('a').evaluateAll((as,url)=>as.some(a=>a.href===url),source);
        await other.close();
        report.stage='complete';
      } catch(e) { report.error = e.name; }
      finally {await context.close()}
    }
  } finally {await browser.close()}
}
import { spawn } from 'node:child_process';
if (process.env.VERCEL_ENV!=='preview') throw Error('Vercel preview only');
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3919'],{stdio:'ignore',env:{...process.env,PRICEAPI_ENABLED:'0',PRICEAPI_KEY:''}});
try {
  for(let n=0;n<40;n++){
    try {const r=await fetch('http://127.0.0.1:3919/');await r.body?.cancel();if(r.ok)break;}catch{}
    await new Promise(resolve=>setTimeout(resolve,200));
  }
  await verify();
} catch(e){result.push({error:e.name,stage:'start'})}
finally {server.kill('SIGTERM');console.log(JSON.stringify(result));}
