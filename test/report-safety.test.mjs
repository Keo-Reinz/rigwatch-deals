import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import { generateKeyPairSync } from 'node:crypto';

test('privileged jobs require main, report and trace checkouts retain no credentials', () => {
  for (const kind of ['refresh','traffic','clicks','trace']) {
    const text = fs.readFileSync(`.github/workflows/${kind}.yml`, 'utf8').replaceAll('\r', '');
    if (kind !== 'trace') {
      const guard = "    if: github.ref == 'refs/heads/main'";
      assert.match(text, /jobs:\n  [\w-]+:\n    if: github.ref == 'refs\/heads\/main'\n/);
      assert.ok(text.indexOf(guard) < text.indexOf('secrets.'));
    }
    if (kind !== 'refresh') assert.match(text, /actions\/checkout@[^\n]+\n        with:\n          persist-credentials: false/);
    const actions = [...text.matchAll(/uses: (\S+)/g)];
    assert.equal(actions.length, 2);
    for (const [, action] of actions) assert.match(action, /@[a-f0-9]{40}$/);
    if (['traffic','clicks'].includes(kind)) {
      assert.ok(text.includes('steps.encrypted.outputs.report'));
      assert.ok(text.includes('bash scripts/commit-report.sh ' + kind));
      assert.doesNotMatch(text, /git add reports|GITHUB_STEP_SUMMARY/);
    }
  }
  const writer = fs.readFileSync('scripts/commit-report.sh', 'utf8');
  assert.ok(writer.includes('^reports/${kind}-[0-9]{4}-[0-9]{2}-[0-9]{2}\\.enc$'));
  assert.ok(writer.includes('git read-tree "$parent"'));
  assert.deepEqual(writer.match(/git add .*/g), ['git add -- "$REPORT"']);
});

test('synthetic click and traffic reports round-trip privately, including failure handling', async t => {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const files = new Map(), logs = [], outputs = [];
  const original = { env: process.env, argv: process.argv, exitCode: process.exitCode };
  t.after(() => Object.assign(process, original));
  process.env = { CLOUDFLARE_ACCOUNT_ID: 'test', CLOUDFLARE_API_TOKEN: 'dummy', DAYS: '9.8', GITHUB_STEP_SUMMARY: 'summary', GITHUB_OUTPUT: 'output' };
  t.mock.method(console, 'log', msg => logs.push(msg));
  t.mock.method(console, 'error', msg => logs.push(msg));
  t.mock.method(fsp, 'readFile', async path => {
    assert.equal(path, 'config/traffic-public-key.pem');
    return publicKey.export({ type: 'spki', format: 'pem' });
  });
  t.mock.method(fsp, 'mkdir', async () => {});
  t.mock.method(fsp, 'writeFile', async (name, value) => files.set(name, value));
  t.mock.method(fsp, 'appendFile', async (path, value) => outputs.push([path, value]));
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (_, { body }) => {
    requests.push(body);
    return { ok: true, json: async () => ({ data: [{ day: '2026-01-01', page: 'demo', item: 'PRIVATE_ITEM', presses: 987654 }] }) };
  });
  await import('../scripts/click-report.mjs?success');
  assert.deepEqual(logs.splice(0), ['report written']);
  assert.equal(requests.length, 3);
  assert.ok(requests.every(query => query.includes("INTERVAL '9' DAY")));
  const [file] = files.keys();
  assert.match(file, /^reports\/clicks-\d{4}-\d{2}-\d{2}\.enc$/);
  assert.doesNotMatch(files.get(file), /PRIVATE_ITEM/);
  assert.deepEqual(outputs, [['output', 'report=' + file + '\n']]);
  globalThis.fetch = async () => { throw new Error('PRIVATE_ITEM 987654'); };
  await import('../scripts/click-report.mjs?failed');
  assert.equal(process.exitCode, 1);
  process.exitCode = original.exitCode;
  assert.deepEqual(logs.splice(0), ['CLICK_REPORT_FAILED']);
  assert.equal(files.size, 1);
  const { writeReport } = await import('../scripts/encrypted-report.mjs');
  await assert.rejects(writeReport('traffic','../../extra','bad'));
  await writeReport('traffic', '2026-01-01', 'test traffic');
  // Node's module loader may read source files through fs.readFileSync (it does on Linux), so pass unknown paths through.
  const realReadFileSync = fs.readFileSync, realReaddirSync = fs.readdirSync;
  t.mock.method(fs, 'readdirSync', (path, ...rest) => String(path).replaceAll('\\', '/').replace(/\/$/, '').endsWith('reports') ? [...files.keys()].map(key => key.slice('reports/'.length)) : realReaddirSync(path, ...rest));
  t.mock.method(fs, 'readFileSync', (path, ...rest) => path === 'private' ? privateKey.export({ type: 'pkcs8', format: 'pem' }) : files.has(path) ? files.get(path) : realReadFileSync(path, ...rest));
  for (const arg of ['--clicks', file, '']) {
    process.argv = ['node','reader','private',arg];
    await import('../scripts/read-traffic.mjs?' + encodeURIComponent(arg));
    assert.match(logs.shift(), arg ? /PRIVATE_ITEM \| demo \| 987654/ : /^test traffic$/);
  }
});
