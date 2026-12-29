import bin from '@sparticuz/chromium';
import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs';
if(process.env.VERCEL_ENV!=='preview')throw Error('preview only');
bin.setGraphicsMode=false;
const cfg={executablePath:await bin.executablePath(),args:bin.args.filter(a=>!['--disable-web-security','--disable-site-isolation-trials','--allow-running-insecure-content'].includes(a))};
const file='tests/isolated-shop.mjs';
const text=readFileSync('tests/shop.mjs','utf8').replace('from "playwright"','from "playwright-core"').replace('of [chromium, webkit]', 'of [chromium]').replace('await type.launch()',`await type.launch(${JSON.stringify(cfg)})`);
writeFileSync(file,text,{flag:'wx'});
try{
 const res=spawnSync(process.execPath,[file],{encoding:'utf8',timeout:85000,env:{...process.env,SITE:'http://127.0.0.1:3222'}});
 console.log(JSON.stringify({exit:res.status,complete:res.stdout.includes('✓'),reason:res.stderr.match(/(TimeoutError|AssertionError|ECONNREFUSED|TypeError|SyntaxError|ERR_MODULE_NOT_FOUND|browserType.launch|ReferenceError|ERR_[A-Z_]+)/)?.[0],lines:[...res.stderr.matchAll(/isolated-shop.mjs:(\d+)/g)].map(m=>m[1]).slice(0,6)}));
 if(res.status!==0)process.exitCode=1;
}finally{unlinkSync(file)}
