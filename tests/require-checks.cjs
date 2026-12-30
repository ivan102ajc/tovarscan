const assert = require('node:assert/strict');
const result = require('../checks/checks.json');
assert.equal(process.env.VERCEL_ENV,'preview');
assert.ok(result.sha && result.sha === process.env.VERCEL_GIT_COMMIT_SHA);
function verifiedCart(suite) {
  assert.equal(suite.exit, 0);
  const data = suite.data;
  assert.deepEqual(data.widths, [1440,390,320,1024]);
  assert.equal(data.stage, 'passed');
  for (const flag of ['entry','mascot','add','sizes','retry']) assert.equal(data[flag],true,flag);
  assert.equal(data.requests,0);
  assert.equal(data.errors,0);
}
if (process.argv[2] === 'release') {
  for (const site of ['https://tovarscan.vercel.app','https://tovarscan-tovarscan.onreza.app']) verifiedCart(result[site]);
} else {
  console.log('stages',Object.keys(result), 'shop', result.shop?.data?.complete, 'personal', result.personal?.data?.auto, 'cart', result.cart?.data?.stage);
  assert.deepEqual(result.scan,[]);
  assert.equal(result.ready,true);
  for (const key of ['base','arithmetic','build','types','pack','cart','shop','personal']) assert.equal(result[key].exit,0,key);
  assert.ok(result.base.checks.some(c=>c.endsWith('pass 68')));
  assert.ok(result.arithmetic.checks.some(c=>c.endsWith('pass 2')));
  assert.equal(result.shop.data.complete,true);
  assert.equal(result.personal.data.fixtureExit,0);
  assert.equal(result.personal.data.auto,true);
  verifiedCart(result.cart);
  assert.ok(result.cart.data[390].price < 810 && result.cart.data[1440].price < 864);
}
console.log('Cloud verification passed for', result.sha);
