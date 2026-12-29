const reports=[];
for(const host of ['tovarscan.vercel.app']){
 const origin='https://'+host;
 for(const query of ['айфон 17 про','айфон 17','iPhone 17 Pro Max','iPhone 17 Pro 256GB','смартфон Apple iPhone 17 Pro','микронаушники Bluetooth','шумомеры']){
  const row={host,query};reports.push(row);
  try{
   const res=await fetch(origin+'/api/live',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','Sec-Fetch-Site':'same-origin'},body:JSON.stringify({marketplace:'Яндекс Маркет',query,page:1}),redirect:'manual',signal:AbortSignal.timeout(21000)});
   row.http=res.status;
   const {items,state,reason,scope,more,resume}=await res.json();
   Object.assign(row,{state,reason,scope,more,resume,count:items?.length,prices:items?.filter(p=>p.price>0).length,titles:items?.slice(0,2).map(p=>p.title.slice(0,93))});
  }catch(e){row.error=e.name}
 }
}
console.log(JSON.stringify(reports));
