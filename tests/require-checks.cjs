const a=require("node:assert/strict"),r=require("../checks/checks.json");
a.ok(r.sha && r.sha===process.env.VERCEL_GIT_COMMIT_SHA); a.equal(r.ready,true);
const d=r.cart.data; a.equal(r.cart.exit,0); a.equal(d.stage,"passed");
a.deepEqual(d.widths,[1440,390,320,1024]); a.equal(d.errors,0); a.equal(d.requests,0);
a.ok(d.sizes && d.retry && d.entry && d.mascot && d.add && d[390].price<810 && d[1440].price<864);
