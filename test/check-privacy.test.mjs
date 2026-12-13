import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { parseSpecs } from '../src/analysis/specs.mjs';
import { checkPage } from '../src/desk-page.mjs';
import { shareFields, sharedCheck } from '../src/analysis/check-share.mjs';

test('checker starts disabled and strips legacy parameters before resources load', () => {
  const html = checkPage('https://example.org');
  const form = html.match(/<form class="check-form[^]*?<\/form>/)[0];
  assert.doesNotMatch(form, / name=/);
  assert.match(form, /type="submit" disabled/);
  assert.match(html, /name="referrer" content="no-referrer"/);
  let url;
  vm.runInNewContext(html.match(/<script>(.*?)<\/script>/)[1], { URL, location: { href: 'https://example.org/check/?t=PRIVATE&p=20&s=4&theme=light' }, history: { replaceState(a,b,u) { url = u.href; } } });
  assert.equal(url, 'https://example.org/check/?theme=light');
});
test('sharing rebuilds only recognised parts and price', async () => {
  const specs = parseSpecs({ title: 'PRIVATE RTX 5070 Ryzen 7 7800X3D 32GB DDR5 1TB SSD PRIVATE' });
  const fields = shareFields(specs, 1540);
  assert.doesNotMatch(fields, /PRIVATE/);
  const shared = sharedCheck('#' + fields + '&title=PRIVATE');
  assert.match(shared.title, /RTX 5070/);
  assert.match(shared.title, /7800X3D/);
  assert.doesNotMatch(shared.title, /PRIVATE/);
  assert.equal(shared.price, 1540);
  assert.equal(sharedCheck('#gpu=PRIVATE&price=10'), null);
  const js = await readFile('web/check.js','utf8');
  assert.doesNotMatch(js, /dataset.title|history.replaceState|searchParams.set/);
  assert.ok(js.indexOf('data-check-share') < js.indexOf("new URL('/check/#"));
});
