const {spawnSync}=require('node:child_process');
const {writeFileSync,mkdirSync}=require('node:fs');
if(process.env.VERCEL_ENV!=='preview')throw Error('preview only');
const summary={sha:process.env.VERCEL_GIT_COMMIT_SHA};
mkdirSync('checks',{recursive:true});
for(const k of ['PRICEAPI_ENABLED','PRICEAPI_KEY','TOVARSCAN_SESSION_KEY','SITE'])delete process.env[k];
for (const site of ['https://tovarscan.vercel.app','https://tovarscan-tovarscan.onreza.app']){
 const r=spawnSync('node',['tests/cart-ui.mjs'],{encoding:'utf8',timeout:160000,maxBuffer:5000000,env:{...process.env,SITE:site}});
 summary[site]={exit:r.status};
 try{const data=JSON.parse(r.stdout);summary[site].data={...data,1440:undefined,390:undefined}}catch{}
}
writeFileSync('checks/checks.json',JSON.stringify(summary));
