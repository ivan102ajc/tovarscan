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
    for (const host of ['tovarscan.vercel.app','tovarscan-tovarscan.onreza.app']) {
      const report = { host, live:[], paid:0, stage:'open' };
      result.push(report);
      const context = await browser.newContext({locale:'ru-RU',viewport:{width:390,height:844},serviceWorkers:'block'});
      const page = await context.newPage();
      page.setDefaultTimeout(11000);
      await context.route('**/*', async r => {
        const u = new URL(r.request().url());
        if (u.pathname === '/api/search' || u.hostname.endsWith('priceapi.ru')) {report.paid++; return r.abort()}
        if (u.origin === `https://${host}` || ['avatars.mds.yandex.net','avatars.mds.yandex.ru'].includes(u.hostname)) return r.continue();
        return r.abort();
      });
      page.on('response', async res => {
        if (res.url().endsWith('/api/live')) {
          const info = res.request().postDataJSON();
          const data = await res.json().catch(() => ({}));
          report.live.push([info.marketplace, info.page, data.state, data.reason, data.items?.length]);
        }
      });
      try {
        await page.goto(`https://${host}/`, {waitUntil:'domcontentloaded'});
        report.stage='submit';
        const field=page.getByRole('textbox',{name:'Поиск товаров'}).or(page.getByRole('searchbox',{name:'Поиск товаров'})).first();
        await field.fill('Logitech MX Master 3S');
        await field.press('Enter');
        report.stage='offers';
        await page.locator('[data-live-pending="0"]').waitFor({timeout:30000});
        const cards=page.locator('.product-title');
        report.count=await cards.count();
        if(!report.count) continue;
        report.title=(await cards.first().innerText()).slice(0,100);
        report.stage='cover';
        report.cover=await page.locator('.product-image-wrap img').first().evaluate(async el=>{await el.decode();return el.naturalWidth});
        const href=await cards.first().getAttribute('href');
        if (!href || !href.startsWith('/product/online-')) continue;
        report.stage='open-detail';
        const other=await browser.newPage({locale:'ru-RU',serviceWorkers:'block'});
        await other.route('**/*', r=>{const u=new URL(r.request().url());if (u.pathname==='/api/search'||u.hostname.endsWith('priceapi.ru')){report.paid++;return r.abort()}return u.origin===`https://${host}` || u.hostname==='avatars.mds.yandex.net'?r.continue():r.abort()});
        await other.goto('https://'+host+href,{waitUntil:'domcontentloaded',timeout:15000});
        await other.locator('h1').filter({hasText:/MX Master 3S/i}).waitFor({timeout:12000});
        report.detail=await other.locator('a[href^="https://market.yandex.ru/card/"]').count()>0;
        await other.close();
        report.stage='complete';
      } catch(e) { report.error = e.name; }
      finally {await context.close()}
    }
  } finally {await browser.close()}
}
verify().catch(e=>result.push({error:e.name,stage:'start'})).finally(()=>console.log(JSON.stringify(result)));
