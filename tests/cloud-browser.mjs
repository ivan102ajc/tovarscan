import { spawn, spawnSync } from 'node:child_process';
import binary from '@sparticuz/chromium';
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
if(process.env.VERCEL_ENV!=='preview')throw Error('preview only');
const host='https://tovarscan.vercel.app';
const report={};
const get=(url,opts={})=>fetch(url,{...opts,redirect:'manual',signal:AbortSignal.timeout(10000)});
async function probe(){
  const checks=await Promise.allSettled([
    (async()=>{
      const r=await get(host+'/api/priceapi',{method:'POST',headers:{Origin:host,'Sec-Fetch-Site':'same-origin'},body:new URLSearchParams({action:'login',q:'ноутбук',sources:'Wildberries,Ozon'})});
      report.start=r.status;
      if(r.status!==303)return;
      const u=new URL(r.headers.get('location'));
      report.pkce=u.origin==='https://priceapi.ru'&&u.pathname==='/oauth/authorize'&&u.searchParams.get('redirect_uri')===host+'/api/priceapi/callback'&&u.searchParams.get('code_challenge_method')==='S256'&&!u.searchParams.has('q');
      if(!report.pkce)return;
      const a=await get(u);report.auth=a.status;
      if(a.status===200)report.loginForm=/type=["']password/.test(await a.text());
      else if(a.headers.has('location')){const v=new URL(a.headers.get('location'),u);report.loginRedirect=v.origin===u.origin && v.pathname==='/login'}
    })(),
    (async()=>{const r=await get('https://priceapi.ru/v1/sites');report.sitesHTTP=r.status;if(!r.ok)return;const data=await r.json();const rows=Array.isArray(data)?data:data.search||data.sites;report.sites=Array.isArray(rows)?rows.filter(x=>['wildberries.ru','ozon.ru','market.yandex.ru','aliexpress.ru','megamarket.ru'].includes(x.site||x.domain||x)).map(x=>[x.site||x.domain||x,x.search??x.supports_search??null]):Object.keys(rows||{}).filter(x=>['wildberries.ru','ozon.ru','market.yandex.ru','aliexpress.ru','megamarket.ru'].includes(x));})(),
    (async()=>{const r=await get('https://priceapi.ru/register');report.register=r.status===200&&/Зарегистрироваться/.test(await r.text());})(),
    (async()=>{const r=await get('https://tovarscan-tovarscan.onreza.app/api/priceapi');report.other=r.status;if(r.ok)report.otherEnabled=(await r.json()).supported===true})()
  ]);report.probes=checks.map(c=>c.status);
}
const test=async()=>{
  const env={PATH:process.env.PATH,HOME:'/tmp',TMPDIR:'/tmp',LANG:'ru_RU.UTF-8',NODE_ENV:'production',TS_ONLY_OFFLINE:'1',NEXT_TELEMETRY_DISABLED:'1'};
  const file='tests/isolated-mobile.mjs';
  const server=spawn(process.execPath,['--require','./tests/personal-transport.cjs','node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3221'],{stdio:'ignore',env});
  try{
    for(let n=0;n<45;n++){try{const r=await get('http://127.0.0.1:3221/api/priceapi');await r.body?.cancel();if(r.ok){report.fixtureReady=true;break}}catch{}await new Promise(r=>setTimeout(r,200))}
    if(!report.fixtureReady)return;
    binary.setGraphicsMode=false;
    const cfg={executablePath:await binary.executablePath(),args:binary.args.filter(a=>!['--disable-web-security','--disable-site-isolation-trials','--allow-running-insecure-content'].includes(a)),timeout:12000};
    const text=readFileSync('tests/personal-ui.mjs','utf8').replace('from "playwright"','from "playwright-core"').replace('of [chromium, webkit]', 'of [chromium]').replace('await type.launch()',`await type.launch(${JSON.stringify(cfg)})`).replace('375 : 1400','375 : 390');
    writeFileSync(file,text,{flag:'wx'});
    const res=spawnSync(process.execPath,[file],{encoding:'utf8',timeout:85000,env:{...env,LD_LIBRARY_PATH:process.env.LD_LIBRARY_PATH||'',FONTCONFIG_PATH:process.env.FONTCONFIG_PATH||''}});
    report.fixtureExit=res.status;report.completed=res.stdout.includes('✓');
    report.batches=[...res.stdout.matchAll(/batch=(\d+)/g)].map(m=>Number(m[1]));
    if(res.stderr.includes('waitForRequest'))report.noRepeat=true;
    report.auto=res.stdout.includes('AUTO_OK');report.notRemembered=res.stderr.includes('AUTOMATIC_NOT_REMEMBERED');
    if(res.status!==0)report.failure={kind:res.stderr.match(/(TimeoutError|AssertionError|ECONNREFUSED|TypeError|SyntaxError|ERR_MODULE_NOT_FOUND|browserType.launch|ReferenceError|ERR_[A-Z_]+)/)?.[0],lines:[...res.stderr.matchAll(/isolated-mobile.mjs:(\d+)/g)].map(m=>m[1]).slice(0,6),expand:res.stderr.includes('Расширить поиск')};
    unlinkSync(file);
  }finally{server.kill('SIGTERM')}
};
try{await test();}catch(e){report.failed=e.name}
console.log(JSON.stringify(report));
if(!report.auto||!report.completed||report.fixtureExit!==0)process.exitCode=1;
