import { selectPcGuide } from '../src/analysis/pc-guide.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

test('fixture build never opens data, even with credentials and overrides', async t => {
  Object.assign(process.env, { FIXTURES_ONLY: '1', PUBLIC_BUILD: '1', EBAY_CLIENT_ID: 'fake', EBAY_CLIENT_SECRET: 'fake',
    RETAIL_FILE: 'data/feed.json', STORE_PAGES_FILE: 'data/pages.json', LOWRATED_FILE: 'data/low.json' });
  const attempts = [];
  for (const method of ['open', 'readFile', 'writeFile', 'readdir']) {
    const original = fs[method];
    t.mock.method(fs, method, (file, ...args) => {
      if (path.resolve(String(file)).startsWith(path.resolve('data') + path.sep)) {
        attempts.push(method);
        throw new Error('Operational data accessed');
      }
      return original(file, ...args);
    });
  }
  await import('../src/build.mjs');
  assert.deepEqual(attempts, []);
  const guide = JSON.parse(await fs.readFile('dist-fixtures/guide.json'));
  const picks = selectPcGuide(guide, { budget: 2500 });
  assert.ok(picks.length && picks.every(p => p.item.perf && p.item.slug && Number.isInteger(p.item.warnings)));
  assert.deepEqual(selectPcGuide(guide, { budget: 1 }), []);
  const results = { children: [], append(node) { this.children.push(node); }, replaceChildren() { this.children = []; } };
  const fields = { '#guide-submit': {}, '#guide-picks': results, '#guide-budget': { value: '2500' }, '#guide-resolution': { value: '1440p' },
    '#guide-genre': { value: 'Any' }, '#guide-refresh': { value: '60' } };
  globalThis.document = { documentElement: { dataset: {} }, querySelector: key => fields[key], querySelectorAll: () => [],
    createElement: () => ({ append(...children) { this.children = children; } }) };
  globalThis.matchMedia = () => ({ matches: true });
  globalThis.location = { search: '' };
  t.mock.method(globalThis, 'fetch', async url => ({ ok: url === '/guide.json', json: async () => guide }));
  await import('../dist-fixtures/site.js');
  await fields['#guide-submit'].onclick();
  assert.equal(results.children.length, picks.length);
  assert.equal(results.children[0].children[1].href, '/deal/' + picks[0].item.slug + '/');
  fields['#guide-budget'].value = '1';
  await fields['#guide-submit'].onclick();
  assert.match(results.textContent, /No PCs fit/);
  // Exercise the published checker with a synthetic input and a local clipboard.
  const submit = { disabled: true }, form = { querySelector: () => submit, addEventListener(k, fn) { this[k] = fn; } };
  const result = { addEventListener(k, fn) { this[k] = fn; }, scrollIntoView() {} };
  Object.assign(fields, { '#check-form': form, '#check-result': result, '#check-title': { value: 'PRIVATE RTX 5070 Ryzen 7 7800X3D 32GB DDR5 1TB SSD' },
    '#check-price': { value: '1480' }, '#check-shipping': { value: '60' }, '.check-report': { dataset: { verdict: 'Fair', score: 70 } }, '[data-check-status]': {} });
  document.documentElement.classList = { add() {} };
  document.body = { classList: { contains: () => false } };
  document.addEventListener = () => {};
  globalThis.window = { addEventListener() {} };
  globalThis.location = { origin: 'https://example.org', search: '', hash: '' };
  const copied = [], requests = [];
  navigator.clipboard = { writeText: async text => copied.push(text) };
  globalThis.fetch = async url => { requests.push(url); return { ok: true, json: async () => [] }; };
  await import('../dist-fixtures/check.js');
  assert.equal(submit.disabled, false);
  form.submit({ preventDefault() {} });
  await new Promise(resolve => setImmediate(resolve));
  assert.match(result.innerHTML, /data-check-share/);
  assert.deepEqual(copied, []);
  for (const key of ['[data-check-share]', '[data-check-discord]']) await result.click({ target: { closest: s => s === key } });
  assert.deepEqual(requests, ['/desk.json']);
  assert.equal(copied.length, 2);
  assert.match(copied[0], /check\/#.*price=1540/);
  assert.doesNotMatch(copied.join(' '), /PRIVATE/);
  // Direct pages reveal neither the price nor the seller link before the visitor acts.
  const detail = { disabled: true, dataset: { lrDetail: 'private' } };
  const content = { hidden: true, replaceChildren() { this.innerHTML = ''; } };
  fields['[data-lr-detail]'] = detail;
  fields['[data-lr-content]'] = content;
  const [sampleCard] = JSON.parse(await fs.readFile('dist-fixtures/desk.json'));
  const low = { ...sampleCard, lr: 1, slug: 'private', t: 'PRIVATE OFFER', url: 'https://example.org/seller', same: [] };
  globalThis.fetch = async url => { requests.push(url); return { ok: true, json: async () => [low] }; };
  await import('../dist-fixtures/desk.js?direct');
  assert.deepEqual(requests, ['/desk.json']);
  assert.equal(detail.disabled, false);
  await detail.onclick();
  assert.equal(requests.at(-1), '/desk-lowrated.json');
  assert.match(content.innerHTML, /PRIVATE OFFER/);
  assert.match(content.innerHTML, /data-seller-out/);
  assert.match(content.innerHTML, /lr-alert/);
  await detail.onclick();
  assert.equal(content.hidden, true);
  assert.equal(content.innerHTML, '');
  const sample = [{ ...guide[0], fps: [[150, 80, 40], [250, 200, 100]] }];
  assert.equal(selectPcGuide(sample, { refreshRate: 144 }).length, 0);
  assert.equal(selectPcGuide(sample, { refreshRate: 144, genre: 'Competitive' }).length, 1);
  assert.equal(selectPcGuide(sample, { resolution: '4K' }).length, 0);
});
