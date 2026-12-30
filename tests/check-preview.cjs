const {spawnSync,spawn}=require('node:child_process');
const {readFileSync,writeFileSync,mkdirSync,existsSync}=require('node:fs');
if(process.env.VERCEL_ENV!=='preview')throw Error('preview only');
const summary={sha:process.env.VERCEL_GIT_COMMIT_SHA};
mkdirSync('checks',{recursive:true});
for(const k of ['PRICEAPI_ENABLED','PRICEAPI_KEY','TOVARSCAN_SESSION_KEY','SITE'])delete process.env[k];
function run(key,cmd,args,site){
 const r=spawnSync(cmd,args,{encoding:'utf8',timeout:160000,maxBuffer:5000000,env:{...process.env,...(site?{SITE:site}:{})}});
 const lines=require('node:util').stripVTControlCharacters(r.stdout+'\n'+r.stderr).split(/\r?\n/).map(x=>x.trim());
 if (key==='base'||key==='arithmetic') {
  const counts=lines.filter(x=>/^(?:#|ℹ) (tests|pass|fail) \d+$/.test(x));
  console.log(key, r.status, counts);
 } else console.log(key, r.status);
 summary[key]={exit:r.status,checks:lines.filter(line=>/^(?:not ok |✖ |[ℹ#] (?:tests|pass|fail) \d+$|(?:[.\w/-]+)\.tsx?:\d+:\d+|Type error:|Error: |\s+\d+ !== \d+|.*error TS\d+)/u.test(line)).map(l=>l.slice(0,145)).slice(0,10)};
 try{summary[key].data=JSON.parse(r.stdout)}catch{}
 return r.status===0;
}
const paths=['app/page.tsx','app/product/[id]/page.tsx','app/cart/page.tsx','app/api/cart/route.ts','app/icon.svg','app/shop.css','components/app-shell.tsx','components/product-card.tsx','components/cart.tsx','components/giraffe.tsx','lib/cart.ts','lib/store.ts','tests/cart-ui.mjs','tests/cart.cjs'];
summary.scan=paths.filter(f=>existsSync(f)&&/(?:\beval\(|child_process|(?:password|secret|api_key|token)\s*=\s*["'][^"']{6,}["']|dangerouslySetInnerHTML|<foreignObject|<script)/i.test(readFileSync(f,'utf8')));
async function verify(){
 run('base','pnpm',['test']);
 if(existsSync('tests/cart.cjs'))run('arithmetic','pnpm',['exec','tsx','--test','tests/cart.cjs']);
 if(!run('build','pnpm',['build']))return;
 run('types','pnpm',['typecheck']);run('pack','node',['tests/live-package.mjs']);
 const server=spawn(process.execPath,['--require','./tests/personal-transport.cjs','node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3222'],{env:{PATH:process.env.PATH,NODE_ENV:'production',HOME:'/tmp',TS_ONLY_OFFLINE:'1',NEXT_TELEMETRY_DISABLED:'1'},stdio:'ignore'});
 try{
  for(let n=0;n<55;n++){try{const r=await fetch('http://127.0.0.1:3222/api/priceapi');await r.body?.cancel();if(r.ok){summary.ready=true;break}}catch{}await new Promise(r=>setTimeout(r,200))}
  if(summary.ready){
   run('cart','node',['tests/cart-ui.mjs']);
   run('shop','node',['tests/shop-smoke.mjs']);
  }
 }finally{server.kill('SIGTERM')}
 if(summary.cart?.exit===0)run('personal','node',['tests/cloud-browser.mjs']);
}
verify().catch(e=>{summary.error=e.name}).finally(()=>writeFileSync('checks/checks.json',JSON.stringify(summary)));
