const {spawnSync}=require('node:child_process');
const {mkdirSync,writeFileSync}=require('node:fs');
if(process.env.VERCEL_ENV!=='preview')throw Error('preview only');
const report={sha:process.env.VERCEL_GIT_COMMIT_SHA};
function check(key,cmd,args){
 const r=spawnSync(cmd,args,{encoding:'utf8',timeout:145000,maxBuffer:3e6});
 const lines=(r.stdout+'\n'+r.stderr).split('\n');
 report[key]={exit:r.status,checks:lines.filter(line=>/^(?:not ok |✖ |[ℹ#] (?:tests|pass|fail) \d+$|(?:[.\w/-]+)\.tsx?:\d+:\d+|Type error:|Error: |\s+\d+ !== \d+)/u.test(line)).map(l=>l.slice(0,150)).slice(0,18)};
 if(key==='probe'||key==='browser')try{report[key].data=JSON.parse(r.stdout)}catch{}
 return r.status===0;
}
delete process.env.TOVARSCAN_SESSION_KEY;
delete process.env.PRICEAPI_KEY;
delete process.env.PRICEAPI_ENABLED;
const paths=['app/api/priceapi/balance/route.ts','app/api/search/route.ts','components/use-result-photos.ts','components/personal-access.tsx','lib/mcp-search.ts','app/api/live/route.ts','app/catalog/page.tsx','lib/market-links.ts','components/search.tsx','lib/live-category.ts','lib/live-search.ts','lib/priceapi.ts','components/search-sources.tsx','components/catalog.tsx','tests/guest-query.cjs'];
const {readFileSync}=require('node:fs');
report.scan=paths.filter(path=>/(?:\beval\(|child_process|(?:password|secret|api_key|token)\s*=\s*["'][^"']{6,}["']|dangerouslySetInnerHTML)/i.test(readFileSync(path,'utf8')));
const base=check('base','pnpm',['test']);
const tests=check('guest','pnpm',['exec','tsx','--test','tests/guest-query.cjs']);
check('probe','pnpm',['exec','tsx','tests/cloud-read.ts']);
if(base && tests && check('build','pnpm',['build'])){
 check('pkg','node',['tests/live-package.mjs']);
 check('browser','node',['tests/cloud-browser.mjs']);
}
mkdirSync('checks',{recursive:true});writeFileSync('checks/checks.json',JSON.stringify(report));
