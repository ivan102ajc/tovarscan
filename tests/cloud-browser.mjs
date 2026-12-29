const reports=[];
for(const host of ['tovarscan.vercel.app','tovarscan-tovarscan.onreza.app']){
 const origin='https://'+host;
 for(const query of ['Микронаушник Bluetooth','Магнитный микронаушник','Микронаушник с микрофоном','Микронаушник','Apple Watch Ultra 2','айфон 17 про 256 гб','Шумомер X42']){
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
