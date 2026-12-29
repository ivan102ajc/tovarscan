if (process.env.VERCEL_ENV!=='preview') throw Error('preview only');
const result=[];
for(const host of ['tovarscan.vercel.app','tovarscan-tovarscan.onreza.app']){
 const origin='https://'+host;
 const query='Микронаушник с микрофоном';
 const entry={host,query};result.push(entry);
 try{
  const res=await fetch(origin+'/api/live',{method:'POST',redirect:'error',cache:'no-store',credentials:'omit',headers:{Origin:origin,'Sec-Fetch-Site':'same-origin','Content-Type':'application/json'},body:JSON.stringify({marketplace:'Яндекс Маркет',query,page:1}),signal:AbortSignal.timeout(24000)});
  const {items,state,reason}=await res.json();
  entry.state=state;entry.reason=reason;
  if(!Array.isArray(items))continue;
  entry.offers=items.length;
  entry.titleMatches=items.filter(p=>/микрофон/i.test(p.title)).length;
  entry.negated=items.filter(p=>/без (?:[а-яё]+ )?микрофон/i.test(p.title)).length;
  entry.missingInName=items.filter(p=>!/микрофон/i.test(p.title)).map(p=>({title:p.title.slice(0,120),evidence:Object.entries(p.characteristics).filter(([k,v])=>/микрофон/i.test(k+' '+v)).slice(0,3)}));
 }catch(e){entry.error=e.name}
}
console.log(JSON.stringify(result));
