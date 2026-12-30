// Diagnostic only. A successful reproduction is NOT a release check.
const assert = require('node:assert/strict');
const result = require('../checks/checks.json');
assert.equal(process.env.VERCEL_ENV,'preview');
assert.ok(result.sha && result.sha === process.env.VERCEL_GIT_COMMIT_SHA);
assert.equal(result.ready,true);
for (const key of ['base','arithmetic','build','types','pack']) assert.equal(result[key].exit,0,key);
const d = result.cart.data;
assert.equal(result.cart.exit,1);
assert.equal(d.stage,'home');
assert.equal(d.line,'49');
assert.equal(d.failure,'AssertionError');
assert.ok(d[1440]?.price>=864 || d[390]?.price>=810);
console.log('Reproduced first price position regression', d[1440]?.price, d[390]?.price);
