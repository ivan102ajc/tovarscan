const {test}=require('node:test');
const assert=require('node:assert/strict');
const {liveSearch}=require('../lib/live-search.ts');
const marketplace='Яндекс Маркет';
test('Вставленная ссылка WB: извлекаем только артикул, соблюдаем выбор площадок',()=>{
  const {searchEntry,markets}=require('../lib/market-links.ts');
  const url='https://www.wildberries.ru/catalog/577312866/detail.aspx?utm_source=share&option=123#comments';
  assert.equal(typeof searchEntry,'function');
  assert.deepEqual(searchEntry(url,markets),{query:'577312866',sources:['Wildberries'],fromLink:true});
  assert.deepEqual(searchEntry('https://wildberries.ru/catalog/577312866/detail.aspx/',markets),searchEntry(url,markets));
  assert.equal(searchEntry(url,['Ozon']),null);
  assert.equal(searchEntry('WB: 577312866',markets).query,'WB: 577312866');
  assert.equal(searchEntry('ozon.ru/search/?text=bad&tracking=123',markets),null);
  assert.deepEqual(searchEntry(' 577312866 ',markets),{query:'577312866',sources:markets,fromLink:false});
});
test('Ссылки на поиск пяти площадок: только фраза, без меток и номера страницы',()=>{
  const {searchEntry,marketplaceSearch,markets}=require('../lib/market-links.ts');
  const query='Logitech MX Master 3S + серый';
  assert.equal(typeof searchEntry,'function');
  for(const m of markets){
    const link=marketplaceSearch(m,query)+'&page=7&utm_source='+'x'.repeat(250)+'#ref';
    assert.deepEqual(searchEntry(link,markets),{query,sources:markets,fromLink:true});
  }
  for (const bad of [
    'https://www.wildberries.ru.example.org/catalog/577312866/detail.aspx',
    'https://name@wildberries.ru/catalog/577312866/detail.aspx',
    'http://www.wildberries.ru/catalog/577312866/detail.aspx',
    'https://www.wildberries.ru/catalog/0012/detail.aspx',
    'https://ozon.ru/search/?text=one&text=two',
    'https://ozon.ru/search/?text=https%3A%2F%2Fexample.org',
    'https://ozon.ru/search/?text='+('x'.repeat(161)),
    'https://ozon.ru/search/?text=%00',
    'https://ozon.ru:9000/search/?text=one',
    'https://example.org/', 'user@example.org', '//example.org/?q=1',
  ]) assert.equal(searchEntry(bad,markets),null);
});
const missingShelf=()=>new Response('<title>Яндекс Маркет</title>',{headers:{'content-type':'text/html'}});
test('Несуществующий раздел модели: ищем текст и продолжаем с правильной страницы, без смены модели',async()=>{
  const query='Logitech MX Master 3S';
  const seen=[];
  const get=async url=>{
    const u=new URL(url);seen.push(u);
    if(u.pathname!=='/search')return missingShelf();
    const page=Number(u.searchParams.get('page')||1);
    return listing(page===2?'Мышь Logitech MX Master 3SE':'Мышь Logitech MX Master 3S',page,true);
  };
  const first=await liveSearch(marketplace,query,1,get);
  assert.equal(first.items.length,1);
  assert.equal(first.more,true);assert.equal(first.resume,'text');
  const second=await liveSearch(marketplace,query,2,get,undefined,first.resume);
  assert.equal(second.state,'ok');assert.equal(second.items.length,0);
  assert.equal(second.more,true);assert.equal(second.resume,'text');
  assert.deepEqual(seen.map(u=>u.pathname),['/category/myshi-logitech-mx-master-3s','/search','/search']);
  assert.ok(seen.slice(1).every(u=>u.searchParams.get('text')===query));
  assert.equal(seen.at(-1).searchParams.get('page'),'2');
});
test('Фильтр по характеристике сохраняется на следующей странице общего раздела',async()=>{
  const query='кофемолка ручная';
  const seen=[];
  const get=async url=>{
    const u=new URL(url);seen.push(u.pathname);
    if(u.pathname!=='/category/kofemolki')return missingShelf();
    const page=Number(u.searchParams.get('page')||1);
    return listing(page===2?'Кофемолка электрическая':'Кофемолка ручная',page,page===1);
  };
  const first=await liveSearch(marketplace,query,1,get);
  assert.equal(first.items.length,1);assert.equal(first.more,true);assert.equal(first.resume,'general');
  const next=await liveSearch(marketplace,query,2,get,undefined,first.resume);
  assert.equal(next.state,'ok');assert.equal(next.items.length,0);assert.equal(next.more,false);
  assert.equal(seen.length,3);assert.equal(seen[2],'/category/kofemolki');
});
test('Скобки, кавычки и длинные тире не ломают точный поиск артикула',async()=>{
  const seen=[];
  for(const name of ['Клещи Knipex KN-8701250','Клещи Knipex KN-8701251']){
    const r=await liveSearch(marketplace,'«Knipex» (87–01–250)',1,async url=>{seen.push(new URL(url).pathname);return listing(name)});
    assert.equal(r.items.length,name.endsWith('250')?1:0);
  }
  assert.deepEqual(seen,['/category/knipex-87-01-250','/category/knipex-87-01-250']);
});
test('Продолжение не принимает URL, подмену источника или номер первой страницы',async()=>{
  const {POST}=require('../app/api/live/route.ts');
  const origin='https://tovarscan.vercel.app';
  for(const patch of [{resume:'https://example.org/'},{resume:'general',marketplace:'Ozon'},{resume:'text',page:1},{resume:'text',session:'x'}]){
    const result=await POST(new Request(origin+'/api/live',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({marketplace,query:'кофемолка ручная',page:2,...patch})}));
    assert.equal(result.status,400);
  }
});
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
test('Если витрины для незнакомой модели нет, ищем исходную фразу и проверяем совпадение',async()=>{
  const query='UniBrand X42';
  for(const [name,n] of [['UniBrand X42 наушники',1],['UniBrand X420 наушники',0]]){
    const seen=[];
    const result=await liveSearch(marketplace,query,1,async url=>{
      const u=new URL(url);seen.push(u);
      if(u.pathname==='/search')return listing(name);
      return new Response('<title>Яндекс Маркет</title>',{headers:{'content-type':'text/html'}});
    });
    assert.equal(result.items.length,n);
    assert.equal(seen.length,2);
    assert.equal(seen[1].searchParams.get('text'),query);
  }
});
test('Неизвестный тип товара: проверяем множественное число, не теряя исходные условия',async()=>{
  for(const [name,n] of [['Мягкий плед из велсофта',1],['Мягкий коврик',0]]){
    const seen=[];
    const result=await liveSearch(marketplace,'плед мягкий',1,async url=>{
      const u=new URL(url);seen.push(u.pathname);
      if(u.pathname==='/category/pledy-myagkiye')return listing(name);
      return new Response('<title>Яндекс Маркет</title>',{headers:{'content-type':'text/html'}});
    });
    assert.equal(result.items.length,n);
    assert.ok(seen.length<=2);
  }
});
test('Незнакомый товар в единственном числе: общий раздел, реальные совпадения и продолжение',async()=>{
  for(const query of ['Микронаушник','микронаушники']){
    const seen=[];
    const get=async url=>{
      const u=new URL(url);seen.push(u.pathname+u.search);
      if(u.pathname!=='/category/mikronaushniki')return missingShelf();
      const page=Number(u.searchParams.get('page')||1);
      return listing(page===1?'Микронаушники беспроводные':'Наушники беспроводные',page,page===1);
    };
    const first=await liveSearch(marketplace,query,1,get);
    assert.deepEqual(seen,['/category/mikronaushniki']);
    assert.equal(first.scope,'category');assert.equal(first.items.length,1);
    assert.equal(first.more,true);
    const next=await liveSearch(marketplace,query,2,get,undefined,first.resume);
    assert.equal(next.items.length,0);assert.equal(seen.at(-1),'/category/mikronaushniki?page=2');
  }
});
test('Память — уточнение модели, а не часть названия раздела: GB и ГБ должны совпасть',async()=>{
  const query='айфон 17 про 256 гб';
  for(const [name,n] of [['Apple iPhone 17 Pro 256GB',1],['iPhone 17 Pro 256 ГБ',1],['iPhone 17 Pro 512GB',0],['iPhone 17 Pro 1256 ГБ',0],['Чехол для iPhone 17 Pro 256 ГБ',0]]){
    const seen=[];
    const page=await liveSearch(marketplace,query,1,async url=>{const path=new URL(url).pathname;seen.push(path);return path==='/category/smartfony-17-pro'?listing(name):missingShelf()});
    assert.equal(page.items.length,n,name);
    assert.deepEqual(seen,['/category/smartfony-17-pro']);
  }
});
test('Несловарный товар с уточнением: продолжаем в общем разделе и не теряем условия',async()=>{
  for(const [query,slug,expected,wrong] of [
    ['Микронаушник Bluetooth','mikronaushniki','Микронаушник магнитный Bluetooth','Наушник Bluetooth'],
    ['Магнитный микронаушник','mikronaushniki','Микронаушники магнитные','Микронаушник капсульный'],
    ['Микронаушник с микрофоном','mikronaushniki','Микронаушник с выносным микрофоном','Микрофон для записи'],
    ['Шумомер X42','shumomery','Шумомер X42','Шумомер X420'],
  ]){
    const seen=[];
    const get=async url=>{
      const u=new URL(url);seen.push(u.pathname+u.search);
      if(u.pathname!=='/category/'+slug)return missingShelf();
      const page=Number(u.searchParams.get('page')||1);
      return listing(page===1?expected:wrong,page,page===1);
    };
    const first=await liveSearch(marketplace,query,1,get);
    assert.deepEqual(first.items.map(p=>p.title),[expected],query);
    assert.equal(first.scope,'category');assert.equal(first.more,true);
    assert.equal(seen.length,2);assert.equal(first.resume,'general');
    const next=await liveSearch(marketplace,query,2,get,undefined,first.resume);
    assert.equal(next.state,'ok');assert.equal(next.items.length,0);
    assert.equal(seen.at(-1),'/category/'+slug+'?page=2');
  }
});
test('Если вычисленного раздела нет, передаём исходный запрос без исправлений',async()=>{
  const query='Микронаушник';
  const seen=[];
  const result=await liveSearch(marketplace,query,1,async url=>{
    const u=new URL(url);seen.push(u);
    return u.pathname==='/search'?listing('Микронаушник Bluetooth'):missingShelf();
  });
  assert.deepEqual(seen.map(u=>u.pathname),['/category/mikronaushniki','/search']);
  assert.equal(seen[1].searchParams.get('text'),query);assert.equal(result.items.length,1);
});
test('Неизвестная модель и отказ вместо раздела не вызывают новых запросов',async()=>{
  for (const [q,path] of [['Микронаушник','mikronaushniki'],['FitLink 192','fitlink-192'],['финики','finiki']]) {
    const seen=[];
    const result=await liveSearch(marketplace,q,1,async url=>{seen.push(new URL(url).pathname);return new Response('',{status:403})});
    assert.equal(result.state,'error');assert.deepEqual(seen,['/category/'+path]);
  }
});
test('Если оба вычисленных раздела отсутствуют, не теряем исходный запрос и страницу',async()=>{
  const query='Микронаушник Bluetooth';
  const seen=[];
  const get=async url=>{
    const u=new URL(url);seen.push(u);
    if(u.pathname!=='/search')return missingShelf();
    assert.equal(u.searchParams.get('text'),query);
    const page=Number(u.searchParams.get('page')||1);
    return listing('Микронаушник Bluetooth',page,page===1);
  };
  const first=await liveSearch(marketplace,query,1,get);
  assert.equal(first.resume,'text');assert.equal(first.items.length,1);
  const second=await liveSearch(marketplace,query,2,get,undefined,first.resume);
  assert.equal(second.items.length,1);assert.equal(seen.at(-1).searchParams.get('page'),'2');
  assert.equal(seen.length,4);
  for(const status of [302,403,429]){
    let calls=0;
    const result=await liveSearch(marketplace,query,1,async()=>++calls===1?missingShelf():new Response('',{status}));
    assert.equal(calls,2);assert.equal(result.state,'error');
  }
});
test('Каждая площадка видна сразу даже по точной модели, сортировка по цене и отдельные предложения сохранены',()=>{
  const {searchProducts}=require('../lib/search.ts');
  const {markets}=require('../lib/market-links.ts');
  const query='Logitech MX Master 3S';
  const rows=markets.flatMap((marketplace,i)=>[0,1,2].map(n=>({marketplace,id:`${i}-${n}`,online:true,price:200+i*10+n,title:query,characteristics:{}})));
  const results=searchProducts(rows,query);
  assert.deepEqual(results.slice(0,markets.length).map(p=>p.marketplace),markets);
  assert.equal(new Set(results.map(p=>p.id)).size,rows.length);
  assert.deepEqual(searchProducts([...rows].reverse(),query,'cheap'),rows);
});
test('Прямая выдача: отсеиваем подмену модели и аксессуары, не сужаем обычный текст',()=>{
  const {filterDirect}=require('../lib/live-search.ts');
  const page={state:'ok',more:true,items:[
    'KNIPEX 82 01 200 Плоскогубцы TwinGrip',
    'KNIPEX 87 01 250 Cobra',
    'Чехол для Knipex 87 01 250',
    'Клещи KNIPEX KN-8701250',
  ].map(title=>({title,characteristics:{}}))};
  assert.deepEqual(filterDirect('Knipex 87 01 250',page).items,[page.items[1],page.items[3]]);
  assert.deepEqual(filterDirect('Knipex',page),page);
  assert.deepEqual(filterDirect('Logitech MX Master 3S',page),{...page,items:[]});
});
test('Сбой не является пустой выдачей: никаких повторов при отказе и проверке',async()=>{
  for(const status of [403,429,302]){
    const seen=[];
    const result=await liveSearch(marketplace,'Knipex 87 01 250',1,async url=>{seen.push(url);return new Response('',{status,headers:{location:'https://example.org/'}})});
    assert.equal(result.state,'error');assert.equal(seen.length,1);
  }
});
