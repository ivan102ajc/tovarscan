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
    for (const host of ['tovarscan.vercel.app','tovarscan-tovarscan.onreza.app']) for (const query of ['Микронаушник','Микронаушник Bluetooth','Микронаушник с микрофоном','айфон 17 про 256 гб','Logitech MX Master 3S','577312866']) {
      const origin = 'https://'+host;
      const report = {host,query,live:[],paid:0,stage:'open'};
      const byId=new Map();
      result.push(report);
      if(query==='Микронаушник') {
        const check=await fetch(origin+'/api/priceapi/balance', {method:'POST',headers:{Origin:origin,'Sec-Fetch-Site':'same-origin'},redirect:'manual',signal:AbortSignal.timeout(10000)});
        report.balanceGuard=[check.status,check.headers.get('cache-control')?.includes('no-store'),(await check.json().catch(()=>({}))).state];
      }
      const context = await browser.newContext({locale:'ru-RU',viewport:{width:390,height:844},serviceWorkers:'block'});
      const page = await context.newPage();
      page.setDefaultTimeout(11000);
      await context.route('**/*', async r => {
        const u = new URL(r.request().url());
        if (r.request().resourceType()==='script' && u.origin===origin && query==='577312866') await new Promise(resolve=>setTimeout(resolve,300));
        if (u.href.includes('privateCheck')||r.request().postData()?.includes('privateCheck')) {report.leak=true;return r.abort()}
        if (u.pathname === '/api/search' || u.hostname.endsWith('priceapi.ru')) {report.paid++; return r.abort()}
        if (u.origin === origin || u.origin==='https://tovarscan.vercel.app' || (r.request().resourceType()==='image' && u.protocol==='https:' && /(?:^|\.)(avatars\.mds\.yandex\.(net|ru)|alicdn\.com|aliexpress-media\.com|st\.aestatic\.net|wbbasket\.ru|wb\.ru)$/.test(u.hostname))) return r.continue();
        return r.abort();
      });
      page.on('response', async res => {
        if (res.url().endsWith('/api/live')) {
          const info = res.request().postDataJSON();
          const data = await res.json().catch(() => ({}));
          for (const p of data.items||[]) byId.set(p.id,p.productUrl);
          report.live.push([info.marketplace, data.reason || data.state, data.items?.length]);
        }
      });
      try {
        const home=await page.goto(origin+'/', {waitUntil:'domcontentloaded',timeout:18000});
        report.http=home.status();
        if(!home.ok() || new URL(page.url()).origin!==origin) continue;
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
        if(query!=='577312866'){
          report.stage='expand';
          const extension=page.locator('.search-now').filter({hasText:'Расширить поиск'});
          await extension.waitFor();
          if(host.endsWith('onreza.app')){
            const u=new URL(await extension.getAttribute('href'));
            report.safe=u.origin==='https://tovarscan.vercel.app' && u.hash==='#connect' && u.pathname==='/catalog' && u.searchParams.get('q')===query && u.searchParams.get('sources')?.split(',').length===5 && [...u.searchParams.keys()].length===2;
            if(!report.safe) continue;
          }
          if(query==='Logitech MX Master 3S' && host==='tovarscan.vercel.app'){
            await extension.click();
            const dialog=page.locator('dialog[open]');
            await dialog.getByRole('button',{name:'Войти через PriceAPI',exact:true}).waitFor();
            report.login=new URL(page.url()).origin==='https://tovarscan.vercel.app' && await dialog.locator('input[name=q]').inputValue()===query && (await dialog.locator('input[name=sources]').inputValue()).split(',').length===5;
            report.reg=await dialog.getByRole('link',{name:'Регистрация',exact:true}).getAttribute('href')==='https://priceapi.ru/register';
            report.noOverflow=await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1);
            await dialog.getByRole('button',{name:'Закрыть настройки поиска'}).click();
            if(host.endsWith('onreza.app')){report.stage='handoff';continue}
          }
        }
        if(!report.count){report.shortcuts=await page.locator('[data-search-market]:visible').count();report.stage='no-results';continue;}
        report.title=(await cards.first().innerText()).slice(0,100);
        report.prices=await page.locator('article .price:not(.unquoted) strong').evaluateAll(ns=>ns.filter(n=>/\d/.test(n.innerText)).length);
        report.unique=await cards.evaluateAll(links=>new Set(links.map(a=>new URL(a.href).pathname)).size);
        if(query!=='577312866'){
          report.match=await cards.evaluateAll((links,q)=>links.filter(a=>{
            const t=a.innerText;
            if(q.startsWith('Микронаушник'))return /микро[ -]?наушник/i.test(t) && (!q.includes('Bluetooth')||/bluetooth/i.test(t)) && (!q.includes('микрофон')||/микрофон/i.test(t));
            if(q.startsWith('айфон'))return /iphone\s*17\s*pro/i.test(t) && /\b256\s*(гб|gb)/i.test(t);
            return /logitech/i.test(t) && /mx\s*master\s*3s\b/i.test(t);
          }).length,query);
          report.covers=await page.locator('article .product-image-wrap img').evaluateAll(async ns=>(await Promise.all(ns.map(async el=>{el.loading='eager'; try{await Promise.race([el.decode(), new Promise(ok=>setTimeout(ok,6000))]);return el.naturalWidth>0}catch{return false}}))).filter(Boolean).length);
        }
        report.stage='cover';
        report.cover=await page.locator('.product-image-wrap img').first().evaluate(async el=>{await el.decode();return el.naturalWidth});
        const href=await cards.first().getAttribute('href');
        if (!href || !href.startsWith('/product/online-')) continue;
        report.stage='open-detail';
        const other=await browser.newPage({locale:'ru-RU',serviceWorkers:'block'});
        await other.route('**/*', r=>{const u=new URL(r.request().url());if (u.pathname==='/api/search'||u.hostname.endsWith('priceapi.ru')){report.paid++;return r.abort()}return u.origin===origin || (r.request().resourceType()==='image' && u.protocol==='https:' && /(?:^|\.)(avatars\.mds\.yandex\.(net|ru)|alicdn\.com|aliexpress-media\.com|st\.aestatic\.net|wbbasket\.ru|wb\.ru)$/.test(u.hostname))?r.continue():r.abort()});
        await other.goto(origin+href,{waitUntil:'domcontentloaded',timeout:15000});
        await other.locator('h1').filter({hasText:report.title.slice(0,30)}).waitFor({timeout:12000});
        const source=byId.get(new URL(href,origin).pathname.split('/').pop());
        report.matchedID=!!source;
        report.detail=!!source && await other.locator('a').evaluateAll((as,url)=>as.some(a=>a.href===url),source);
        await other.close();
        report.stage='complete';
      } catch(e) { report.error = e.name; }
      finally {await context.close()}
    }
  } finally {await browser.close()}
}
if (process.env.VERCEL_ENV!=='preview') throw Error('Vercel preview only');
try {await verify()} catch(e){result.push({error:e.name,stage:'start'})}
finally {console.log(JSON.stringify(result))}
