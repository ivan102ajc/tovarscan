const {test}=require('node:test');
const assert=require('node:assert/strict');
const {existsSync}=require('node:fs');
const route='app/api/cart/route.ts';
const row=(price,quantity=1,marketplace='Ozon')=>({price,quantity,marketplace});
async function post(rows){
  assert.ok(existsSync(route),'Missing server quote endpoint');
  return require('../'+route).POST(new Request('https://tovarscan.vercel.app/api/cart',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(rows),
  }));
}
test('sum quantities by marketplace in kopecks, never price unknown goods at zero',async()=>{
 const res=await post([row(10.03,3),row(3.14),row(2.22,2,'Wildberries'),row(null,3,'Wildberries')]);
 assert.equal(res.status,200);assert.match(res.headers.get('cache-control'),/no-store/);
 const data=await res.json();assert.equal(data.total,37.67);assert.equal(data.count,9);assert.equal(data.missing,3);
 assert.deepEqual(data.lines,[30.09,3.14,4.44,null]);assert.equal(data.markets.Ozon,33.23);assert.equal(data.markets.Wildberries,4.44);
 const unknown=await (await post([row(null)])).json();assert.equal(unknown.total,null);assert.equal(unknown.markets.Ozon,null);
});
test('reject invalid quantities, stores and excessive totals',async()=>{
 for(const invalid of [row(-2),row(10,-1),row(0,0),row(15,1.3),row(15,100),row('22'),row(1,1,'constructor'),row(1e40)])assert.equal((await post([invalid])).status,400);
});
