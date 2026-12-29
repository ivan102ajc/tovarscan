const {test}=require('node:test');
const assert=require('node:assert/strict');
const {liveSearch}=require('../lib/live-search.ts');
const marketplace='Яндекс Маркет';
function listing(name,page=1,more=false){
  const widgets=structuredClone(require('./fixtures/category.json'));
  widgets['@light/AddToCartButton']['/item/addToCartButton'].pendingCartItem.name=name;
  widgets['@marketfront/SearchSchemaOrg']['/searchSchemaOrg'].items[0].name=name;
  return new Response(`<noframes data-apiary="patch">${JSON.stringify({widgets})}</noframes>"itemsPerPage":8,"pageCount":10,"hasNextPage":${more},"page":${page},`,{headers:{'content-type':'text/html'}});
}
test('Свободное название вне словаря: сохраняем модель, включая ведущий ноль, отбрасываем соседний артикул',async()=>{
  const seen=[];
  for(const [name,n] of [['Клещи Knipex Cobra KN-8701250',1],['Клещи Knipex Cobra KN-8701251',0],['Клещи Knipex Cobra 87 01 250',1],['Клещи другой марки 8701250',0]]){
    const result=await liveSearch(marketplace,'Knipex 87 01 250',1,async url=>{seen.push(String(url));return listing(name)});
    assert.equal(result.items.length,n,name);
    assert.equal(seen.at(-1),'https://market.yandex.ru/category/knipex-87-01-250');
    assert.equal(result.scope,'category');
  }
});
test('Русские уточнения участвуют в запросе, а не только в фильтрации первой страницы',async()=>{
  const seen=[];
  const result=await liveSearch(marketplace,'кофемолка ручная керамическая',1,async url=>{seen.push(String(url));return listing('Кофемолка ручная с керамическими жерновами')});
  assert.ok(seen[0].includes('ruchn') && seen[0].includes('keramichesk'));
  assert.equal(result.items.length,1);
});
test('Если первое совпадение только на второй странице, гость видит его сразу, продолжение — с третьей',async()=>{
  const pages=[];
  const result=await liveSearch(marketplace,'кроссовки белые 43',1,async url=>{
    const p=Number(new URL(url).searchParams.get('page')||1); pages.push(p);
    return listing(p===2?'Белые кроссовки, размер 43':'Чёрные кроссовки, размер 42',p,true);
  });
  assert.deepEqual(pages,[1,2]); assert.equal(result.items.length,1);
  assert.equal(result.nextPage,3); assert.equal(result.more,true);
});
test('Сбой не является пустой выдачей: никаких повторов при отказе и проверке',async()=>{
  for(const status of [403,429,302]){
    const seen=[];
    const result=await liveSearch(marketplace,'Knipex 87 01 250',1,async url=>{seen.push(url);return new Response('',{status,headers:{location:'https://example.org/'}})});
    assert.equal(result.state,'error');assert.equal(seen.length,1);
  }
});
