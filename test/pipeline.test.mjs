import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { normaliseItems } from '../src/normalise.mjs';
import { scoreDeals } from '../src/scorer.mjs';
import { updateHistory } from '../src/history.mjs';
import { dealCard, aboutPage, privacyPage, calculators } from '../src/render.mjs';

const fixture = JSON.parse(await fs.readFile('fixtures/ebay-search.json', 'utf8'));
test('normaliser keeps eligible new gaming desktops and excludes unsuitable listings', () => {
  const all = fixture.itemSummaries.map(item => ({ ...item, _fakeStore: item._fakeStore || '' }));
  const kept = normaliseItems(all, new Date(fixture.checkedAt));
  const included = kept.filter(item => item.section === 'full');
  assert.equal(included.length, 48);
  assert.ok(included.every(item => item.gpu && item.price >= 800 && item.price <= 6000));
  assert.ok(kept.every(item => ['full', 'used', 'nogpu', 'vague'].includes(item.section)));
  assert.deepEqual(kept.filter(item => item.section === 'used').map(item => item.cond).sort(), ['Refurbished', 'Used']);
  assert.ok(!included.some(item => item.title.includes('laptop') || item.title.includes('parts only')));
});
test('normaliser finds specs and all listed GPU families', () => {
  const items = normaliseItems(fixture.itemSummaries.slice(0, 48), new Date(fixture.checkedAt));
  assert.ok(items.every(item => item.ram >= 16 && item.storageTb > 0 && item.cpu));
  assert.ok(new Set(items.map(item => item.gpu)).size >= 10);
});
test('scorer uses history, bonuses and recent price drops', () => {
  const now = new Date('2026-12-05T00:00:00Z');
  const current = [{id:'x',gpu:'RTX 5060',price:1000,ram:32,storageTb:2,store:'Store',checkedAt:now.toISOString()}];
  const history = [{id:'x',gpu:'RTX 5060',price:1200,date:'2026-12-01T00:00:00Z'}];
  const [scored] = scoreDeals(current, history, now);
  assert.equal(scored.drops, true);
  assert.equal(scored.dropPercent, 17);
  assert.ok(scored.score > 70);
});
test('history is reduced to the fields needed and pruned to 90 days', () => {
  const now = new Date('2026-12-05T00:00:00Z');
  const kept = updateHistory([{id:'old',price:5,date:'2026-08-01T00:00:00Z',title:'old',seller:'x'}, {id:'x',price:1100,date:'2026-12-01T00:00:00Z',extra:'drop'}], [{id:'x',price:1000,title:'current',seller:'seller'}], now);
  assert.equal(kept.length, 2);
  assert.ok(kept.every(row => !('extra' in row)));
});
test('deal cards disclose affiliate rel and key pages include required copy', () => {
  const card = dealCard({ title:'Test PC', price:999, gpu:'RTX 5060', seller:'seller', url:'https://www.ebay.com.au/itm/FAKE', checkedAt:new Date().toISOString() });
  assert.match(card, /rel="sponsored nofollow noopener"/);
  assert.match(aboutPage, /Affiliate disclosure/);
  assert.match(privacyPage, /no accounts, cookies/);
  assert.match(privacyPage, /We store no IP address/);
  assert.match(calculators.psu, /wattage/);
  assert.match(calculators.monitor, /PPI/);
});
test('generated pages have resolving internal links and secure absolute buy links', async () => {
  const root = path.resolve('dist');
  const files = [];
  const walk = async dir => { for (const entry of await fs.readdir(dir,{withFileTypes:true})) { const full=path.join(dir,entry.name); entry.isDirectory()?await walk(full):entry.name.endsWith('.html')&&files.push(full); } };
  await walk(root);
  assert.ok(files.length >= 10, 'expected the full static page set');
  for (const file of files) {
    const html = await fs.readFile(file,'utf8');
    for (let [,href] of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
      href = href.split(/[?#]/)[0] || '/';
      if (href.startsWith('https://www.ebay.com.au/itm/')) continue;
      if (/^https?:/.test(href)) continue;
      if (href.startsWith('#') || href.startsWith('data:')) continue;
      assert.ok(href.startsWith('/'), `${file}: expected root-relative link ${href}`);
      const target = href === '/' ? path.join(root,'index.html') : path.join(root,href.slice(1), href.endsWith('/') ? 'index.html' : '');
      const normalized = path.resolve(target);
      assert.ok(normalized.startsWith(root), `link escapes dist: ${href}`);
      await fs.access(normalized).catch(() => assert.fail(`${file}: missing ${href}`));
    }
    for (const [,href] of html.matchAll(/<a[^>]+class="button"[^>]+href="([^"]+)"/g)) assert.match(href,/^https:\/\//);
  }
});
