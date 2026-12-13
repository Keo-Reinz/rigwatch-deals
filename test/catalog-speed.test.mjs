import { buildGamePages, gamePageUrls } from '../src/game-pages.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { writeCatalog } from '../src/catalog-pages.mjs';
import { deskSummary } from '../src/desk-data.mjs';
import { catalogPass, catalogOrder, distanceFrom, loadIndex, catalogIndex, unpackCatalog, renderCards, renderTable } from '../web/catalog.js';

const base = 'https://example.org';
function sample(n) {
  return { id: 'item-' + n, slug: 'test-' + n, t: 'Test & PC ' + n, g: 'RTX 5070', c: 'Ryzen 7', sc: 80, rs: [80, 'Good', 75, 80, 90, 80, 'Good price'],
    med: 1600, p: 1500 + n, ship: 60, vpk: 23, flags: [['warn','detail only']], q: [['Memory','good']], games: [], parts: [], hist: [1500],
    url: 'https://example.org/product', known: true, seller: 'Store', storeSlug: 'store', channel: 'web', affiliate: false };
}

for (const root of ['/pcs/', '/laptops/']) test(root + ' serves complete, disjoint pages with links and sitemap entries', async () => {
  const home = root === '/pcs/', files = new Map(), urls = [];
  const list = Array.from({ length: 51 }, (_, i) => home ? sample(i) : { ...sample(i), sec: 'laptop', screenInches: 16, rs: null });
  await writeCatalog({ path: root, list, home, base, kind: home ? 'pc' : 'laptop', summary: deskSummary(list, '2026-12-12T00:00:00Z'),
    title: 'Test catalog', intro: 'Test' }, (path, content) => files.set('/' + path, content), urls);
  assert.deepEqual(urls, [root + 'page/2/', root + 'page/3/']);
  const paths = [root, ...urls], ids = [];
  for (const [i, path] of paths.entries()) {
    const html = files.get(path + 'index.html');
    assert.ok(Buffer.byteLength(html) < 350000);
    assert.ok(html.includes(`rel="canonical" href="${base}${path}"`));
    assert.ok(html.includes(`data-index="${root}catalog.json"`));
    assert.ok(html.includes('Affiliate disclosure:'));
    for (const [rel, target] of [['prev',paths[i-1]], ['next',paths[i+1]]]) {
      assert.equal(html.includes(`<link rel="${rel}"`), !!target);
      if (target) {
        assert.ok(html.includes(`<link rel="${rel}" href="${base}${target}"`));
        assert.ok(html.includes(`rel="${rel}" href="${target}#all"`));
      }
    }
    assert.doesNotMatch(html, /data-table-row|<table class="tbl">/);
    const cards = [...html.matchAll(/<article [^>]*data-deal [^>]*data-id="([^"]+)"/g)];
    assert.equal(cards.length, i === 2 ? 1 : 25);
    ids.push(...cards.map(m => m[1]));
  }
  assert.deepEqual(ids, list.map(d => d.id));
  const json = files.get(root + 'catalog.json');
  assert.doesNotMatch(json, /detail only|"hist"|"games"|"parts"/);
  const indexed = unpackCatalog(JSON.parse(json));
  assert.deepEqual(indexed.map(d => d.id), ids);
  assert.equal(renderCards(indexed, indexed), renderCards(list, list));
  assert.equal(renderTable(indexed, !home), renderTable(list, !home));
  if (!home) assert.match(renderTable(indexed, true), /<th>Laptop<\/th>.*<th>Screen<\/th>/);
});

test('restricted listings stay outside the public index', () => {
  const low = { ...sample(5), lr: 1 };
  assert.deepEqual(unpackCatalog(catalogIndex([low])), []);
  assert.match(renderTable([low], false), /Lower-rated seller/);
});

test('index filters include off-page matches and use delivered price, source, tabs, screen and distance', async t => {
  const list = Array.from({ length: 30 }, (_, i) => sample(i));
  const target = { ...sample(30), p: 1540, drops: true, g: 'RTX 5070 Laptop GPU', c: 'Ryzen 7 X3D', st: 'NSW', ll: [-33,151],
    vr: 16, ramGb: 32, stGb: 1000, sec: 'laptop', laptopUsed: true, screenInches: 16, storeSlug: 'special', t: 'Fast machine' };
  const json = JSON.stringify(catalogIndex([...list, target]));
  let requests = 0;
  t.mock.method(globalThis, 'fetch', async () => { requests++; return { ok: true, json: () => JSON.parse(json) }; });
  const [rows] = await Promise.all([loadIndex('/test/catalog.json'), loadIndex('/test/catalog.json')]);
  assert.equal(requests, 1);
  const near = { state: 'NSW', location: { lat: -33, lon: 151 }, radius: 25 };
  for (const d of rows) d.distance = distanceFrom(d, near.location);
  const state = { sec: 'used', source: 'special', screen: '15-16', band: 'Good', gpus: [target.g], budget: 'lt2', vram: 16,
    toggles: new Set(['x3d','ram32','tb1','drops']), q: 'fast 5070 32GB under 1600' };
  const matches = changes => rows.filter(d => catalogPass({ ...state, ...changes }, near, [{ key: 'rtx 5070' }])(d));
  assert.deepEqual(matches({}).map(d => d.id), [target.id]);
  for (const changes of [{ budget: 'lt15' }, { source: 'store' }, { sec: 'full' }, { screen: '17' }, { screen: '14' },
    { vram: 24 }, { gpus: ['RTX 5090'] }, { q: 'other' }, { band: 'Skip' }, { onlySet: new Set() }]) assert.equal(matches(changes).length, 0);
  near.state = 'VIC';
  assert.equal(matches({}).length, 0);
  near.state = 'all';
  rows.at(-1).distance = 26;
  assert.equal(matches({}).length, 0);
});

test('all sorts work without rendered cards', () => {
  const a = { ...sample(1), med: 1501, vsDiy: 50, gp: 30, distance: 20, created: '2026-11-01' };
  const b = { ...sample(2), rs: [95, 'Excellent'], med: 2000, vsDiy: -50, gp: 40, distance: 0, created: '2026-12-01' };
  for (const key of ['nearest','score','perf','vsdiy','newest','under']) assert.equal(catalogOrder([a,b], key)[0], b);
  assert.equal(catalogOrder([b,a], 'price')[0], a);
});

test('desk handlers fetch once on demand and switch between visible cards and rows', async t => {
  const fields = {};
  function element(dataset = {}) {
    return {
      dataset, innerHTML: '', classList: { add() {}, toggle() {}, contains: () => false },
      addEventListener(k, fn) { this[k] = fn; }, setAttribute() {}, replaceChildren() { this.innerHTML = ''; },
      querySelector: key => fields[key], querySelectorAll: key => key === '#viewSeg [data-view]' ? views : [],
    };
  }
  const views = [element({ view: 'cards' }), element({ view: 'table' })];
  for (const selector of ['#q2','#query','#price','#sort','#src','#screen','#allHeading','#moreRow','[data-more]',
    '[data-empty]','[data-shown]','[data-total]','[data-reset-inline]','[data-catalog-table]','#deal-grid']) fields[selector] = element();
  fields['#all[data-kind]'] = element({ index: '/laptops/catalog.json', offset: '0', kind: 'laptop' });
  const grid = fields['#deal-grid'], table = fields['[data-catalog-table]'];
  grid.innerHTML = 'initial';
  const list = Array.from({ length: 30 }, (_, i) => ({ ...sample(i), sec: 'laptop', screenInches: i === 29 ? 14 : 17 }));
  const calls = [];
  t.mock.method(globalThis, 'fetch', async url => {
    calls.push(url);
    return { ok: true, json: () => url === '/radar.json' ? { deals: [] } : JSON.parse(JSON.stringify(catalogIndex(list))) };
  });
  Object.assign(globalThis, {
    document: { ...element(), documentElement: element(), body: element() },
    window: element(), matchMedia: () => ({ matches: true }), history: { replaceState() {} },
    location: new URL(base + '/laptops/'), addEventListener() {}, innerHeight: 700, scrollY: 0
  });
  await import('../web/desk.js?handlers');
  assert.deepEqual(calls, []);
  assert.equal(grid.innerHTML, 'initial');
  const flush = () => new Promise(resolve => setImmediate(resolve));
  fields['#screen'].value = '14';
  fields['#screen'].change();
  await flush();
  assert.match(grid.innerHTML, /data-id="item-29"/);
  assert.equal(fields['[data-total]'].textContent, 1);
  assert.equal(table.innerHTML, '');
  views[1].click();
  await flush();
  assert.equal(grid.innerHTML, '');
  assert.match(table.innerHTML, /data-table-row data-id="item-29"/);
  fields['[data-reset-inline]'].click();
  await flush();
  assert.equal(table.innerHTML.match(/data-table-row/g).length, 25);
  fields['[data-more]'].click();
  await flush();
  assert.equal(table.innerHTML.match(/data-table-row/g).length, 30);
  views[0].click();
  fields['#q2'].value = 'xyzzy';
  fields['#q2'].input();
  await flush();
  assert.equal(fields['#query'].value, 'xyzzy');
  assert.equal(fields['[data-empty]'].hidden, false);
  assert.deepEqual(calls, ['/laptops/catalog.json']);
  // A reduced-motion visit loads the radar once without starting animation or map work.
  await import('../web/deck.js?static');
  assert.deepEqual(calls, ['/laptops/catalog.json','/radar.json']);
});

test('game filters stay inside the recommended list and budget across pages', () => {
  const deals = Array.from({ length: 26 }, (_, n) => ({ ...sample(n), ramGb: 32, gp: 70, cp: 80, stGb: 1000, p: 1200 }));
  deals.push({ ...deals[0], id: 'too-expensive', p: 3000 });
  const pages = buildGamePages({ deals, summary: { refreshedAt: '2026-12-12T00:00:00Z' }, base });
  const root = '/games/apex-legends/under-1500/';
  const first = pages.find(p => p.url === root);
  assert.equal(first.index.length, 26);
  assert.ok(first.index.every(d => d.p < 1500));
  assert.ok(gamePageUrls(pages).includes(root + 'page/2/'));
  const last = pages.find(p => p.url === root + 'page/2/');
  assert.ok(last.html.includes(`data-index="${root}catalog.json"`));
  assert.match(last.html, /data-id="item-25"/);
});
