const { spawnSync } = require('node:child_process');
const { mkdirSync, writeFileSync } = require('node:fs');
if (process.env.VERCEL_ENV !== 'preview') throw Error('Preview only');
const report = { sha: process.env.VERCEL_GIT_COMMIT_SHA };
for (const [command, ...args] of [['pnpm', 'test'], ['pnpm', 'build'], ['node', 'tests/live-package.mjs']]) {
  const res = spawnSync(command, args, { encoding: 'utf8' });
  const lines = (res.stdout + '\n' + res.stderr).split('\n');
  report[args[0]] = { exit: res.status, checks: lines.filter(line => /^(?:not ok |✖ |[ℹ#] (?:tests|pass|fail) \d+$|(?:[.\w/-]+)\.tsx?:\d+:\d+$)/u.test(line)).map(l => l.slice(0,125)).slice(0,14) };
  if (res.status !== 0) break;
}
const browser = spawnSync('node', ['tests/cloud-browser.mjs'], { encoding:'utf8', timeout:120000 });
if (browser.status === 0) report.browser=JSON.parse(browser.stdout);
else report.browser={ status:browser.status, signal:browser.signal };
const probe = spawnSync('pnpm', ['exec', 'tsx', 'tests/cloud-guest.ts'], { encoding: 'utf8' });
if (probe.status === 0) report.queries = JSON.parse(probe.stdout);
mkdirSync('checks', { recursive: true });
writeFileSync('checks/checks.json', JSON.stringify(report));
