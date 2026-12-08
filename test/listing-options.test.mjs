import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { applyVariation } from '../src/options.mjs';
import { fetchItemDetails } from '../src/sources/item-details.mjs';
import { normaliseItem } from '../src/normalise.mjs';
import { scoreDeals } from '../src/scorer.mjs';
import { card, breakdown } from '../web/desk-render.js';

const itemId = 'v1|286725105398|588752361116';
const otherId = 'v1|286725105398|588752361117';
const title = 'Custom DDR5 RTX 5070 Gaming PC Computer';
const variation = (id, cpu, gpu, memory, storage, price) => ({ itemId: id, price: { value: String(price), currency: 'AUD' }, localizedAspects: [
  { name: 'Processor', value: cpu }, { name: 'Graphics Processing Unit', value: gpu }, { name: 'Memory', value: memory },
  { name: 'Storage', value: storage }, { name: 'Case', value: 'Mesh Tower' }, { name: 'Operating System', value: 'Windows 11' }, { name: 'Warranty', value: '3 years' }
] });
const group = { items: [
  variation(itemId, 'Intel Core i9-12900K', 'NVIDIA GeForce RTX 4070 12GB', '32 GB DDR5', '1 TB NVMe SSD', 2200),
  variation(otherId, 'AMD Ryzen 7 9800X3D', 'NVIDIA GeForce RTX 5070', '64 GB DDR5', '5 TB NVMe SSD', 2800)
] };
const searchItem = { itemId, title, price: { value: '2200', currency: 'AUD' }, shippingOptions: [{ shippingCost: { value: '100' } }], itemLocation: { country: 'AU' },
  itemAffiliateWebUrl: 'https://www.ebay.com.au/itm/286725105398?campid=77', itemWebUrl: 'https://www.ebay.com.au/itm/286725105398', _fakeStore: 'Example Store' };

test('variation group selects exact aspects and price, makes affiliate deep links and exposes other choices', () => {
  const item = applyVariation(searchItem, group);
  const normal = normaliseItem(item, new Date('2026-12-07T00:00:00Z'));
  assert.equal(normal.specs.gpu.key, 'rtx 4070');
  assert.equal(normal.specs.cpu.key, 'core i9 12900k');
  assert.equal(normal.specs.ram.gb, 32);
  assert.equal(normal.specs.storageTotalGB, 1000);
  assert.equal(normal.price, 2200);
  assert.match(normal.url, /campid=77/);
  assert.match(normal.url, /[?&]var=588752361116(?:&|$)/);
  assert.match(item.itemWebUrl, /[?&]var=588752361116(?:&|$)/);
  assert.equal(normal.options.count, 2);
  assert.match(normal.options.chosen, /RTX 4070.*Core i9-12900K.*32 GB.*1 TB/);
  assert.equal(normal.options.others[0][1], 2800);
  assert.match(normal.options.others[0][2], /[?&]var=588752361117(?:&|$)/);
  assert.equal(normal.options.titleMismatch, true);
  assert.equal(normal.specs.warrantyYears, 3);
});

test('item and group lookups are cached and the group costs one detail call', async () => {
  let groupCalls = 0, itemCalls = 0;
  const fetchImpl = async url => {
    if (String(url).includes('oauth2/token')) return { ok: true, json: async () => ({ access_token: 'fixture' }) };
    if (String(url).includes('get_items_by_item_group')) { groupCalls++; return { ok: true, json: async () => group }; }
    itemCalls++;
    if (String(url).includes('item_ids=')) return { ok: true, json: async () => ({ items: [itemId, otherId].map(id => ({ itemId: id, title, localizedAspects: [], price: { value: '2200', currency: 'AUD' } })) }) };
    return { ok: true, json: async () => ({ itemId, title, localizedAspects: [], price: { value: '2200', currency: 'AUD' } }) };
  };
  const result = await fetchItemDetails([itemId, otherId], { cache: {}, env: { EBAY_CLIENT_ID: 'fixture', EBAY_CLIENT_SECRET: 'fixture' }, fetchImpl, maxCalls: 3 });
  assert.equal(result.calls, 2);
  assert.equal(itemCalls, 1);
  assert.equal(groupCalls, 1);
  assert.equal(result.cache.__groups['286725105398'].items.length, 2);
  assert.doesNotMatch(JSON.stringify(result.cache), /description|seller|username/i);
});

test('overseas listings are excluded and postage is included in value per $1,000', () => {
  const overseas = normaliseItem({ ...searchItem, itemLocation: { country: 'NZ' } });
  assert.ok(overseas.excludeReasons.includes('Ships from overseas'));
  const item = normaliseItem(applyVariation(searchItem, group));
  const scored = scoreDeals([item], [], new Date('2026-12-07T00:00:00Z'))[0];
  assert.equal(scored.totalPrice, 2300);
  assert.ok(Math.abs(scored.valuePer1k - scored.gameScore * 1000 / 2300) < 0.0001);
  assert.equal(scored.diyEstimate.difference, 2300 - scored.diyEstimate.total);
});

test('typical prices use postage when it is known', () => {
  const rows = [1500, 2000, 3100, 4000].map((total, index) => ({ ...normaliseItem(applyVariation(searchItem, group)), id: `median-${index}`,
    title: `Distinct ${index} RTX 4070 gaming desktop`, price: total - [500, 0, 100, 0][index], shipping: [500, 0, 100, 0][index] }));
  const scored = scoreDeals(rows, [], new Date('2026-12-07T00:00:00Z'));
  assert.ok(scored.every(item => item.medianPrice === 2550));
});

test('non-variation items keep their original title, parts and URL', async () => {
  const raw = JSON.parse(await fs.readFile('test/fixtures/item-details.json', 'utf8'));
  const plain = { ...raw, itemSpecifics: raw.localizedAspects.map(x => ({ name: x.name, value: x.value })), itemLocation: { country: 'AU' }, itemWebUrl: 'https://www.ebay.com.au/itm/fixture-1', title: 'Ryzen 7 7800X3D RTX 5070 32GB DDR5 2TB NVMe SSD', _fakeStore: 'Example Store' };
  const result = normaliseItem(plain);
  assert.equal(result.url, plain.itemWebUrl);
  assert.equal(result.specs.gpu.key, 'rtx 5070');
  assert.equal(result.specs.ram.gb, 32);
  assert.equal(result.specs.storageTotalGB, 2000);
  assert.equal(result.options, undefined);
});

test('Browse search requests Australian item locations', async () => {
  const source = await fs.readFile('src/sources/ebay.mjs', 'utf8');
  assert.match(source, /itemLocationCountry:AU/);
});

test('deal card and Parts breakdown show the scored option and sponsored links to alternatives', () => {
  const d = { id: itemId, slug: '286725105398-588752361116', t: title, p: 2200, paid: 2300, med: 2500, top: 10, flags: [], q: [],
    g: 'RTX 4070', c: 'Core i9-12900K', ram: '32 GB DDR5', st: '1 TB NVMe', diy: 2000, sc: 70, vpk: 10, gp: 60, cp: 70,
    known: false, seller: 'eBay seller', options: { count: 2, chosen: 'RTX 4070 12GB · Core i9-12900K · 32 GB · 1 TB', titleMismatch: true,
      others: [['RTX 5070 · Ryzen 7 9800X3D · 64 GB · 5 TB', 2800, 'https://www.ebay.com.au/itm/286725105398?campid=77&var=588752361117']] },
    parts: [], games: [], same: [], hist: [], url: searchItem.itemAffiliateWebUrl, drop: 0, qs: '', statedParts: 0, created: null };
  const cardHtml = card(d);
  assert.match(cardHtml, /Seller offers 2 configurations\. Scored as: RTX 4070/);
  const partsHtml = breakdown(d, { byId: {} }, { tab: 'parts' });
  assert.match(partsHtml, /Other configurations on this listing/);
  assert.match(partsHtml, /var=588752361117/);
  assert.match(partsHtml, /rel="sponsored nofollow noopener"/);
});
