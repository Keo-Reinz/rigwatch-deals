import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { cleanPartTitle, withinSanityRange, choosePartTargets, collectPartPrices, livePriceShape, PART_PRICE_CALL_CAP, matchesPartTarget } from '../src/sources/part-prices.mjs';
import { compactDeal } from '../src/analysis/compact-deal.mjs';
import { cheapestOffers } from '../src/analysis/parts-match.mjs';

test('part listing title exclusions and sanity range are conservative', () => {
  assert.equal(cleanPartTitle('MSI GeForce RTX 5070 Gaming Trio 12GB'), true);
  assert.equal(cleanPartTitle('MSI RTX 5070 RTX 5080 graphics cards'), false);
  for (const title of ['RTX 5070 laptop', 'RTX 5070 bundle', 'RTX 5070 for parts', 'RTX 5070 used', 'RTX 5070 refurbished', 'RTX 5070 mining', 'RTX 5070 cooler only', 'RTX 5070 bracket', 'RTX 5070 box only', 'RTX 5070 / RTX 5080']) assert.equal(cleanPartTitle(title), false, title);
  assert.equal(matchesPartTarget({ kind: 'cpu', key: 'ryzen 5 5600', label: 'Ryzen 5 5600', fallback: 160 }, { title: 'AMD Ryzen 5 5600 6-Core Desktop Processor' }), 'amd ryzen 5 5600');
  assert.equal(matchesPartTarget({ kind: 'gpu', key: 'rtx 5070', label: 'RTX 5070', fallback: 920 }, { title: 'MSI GeForce RTX 5070 Gaming Trio 12GB Graphics Card' }), 'rtx 5070/msi trio');
  assert.equal(withinSanityRange(500, 1000), true);
  assert.equal(withinSanityRange(499, 1000), false);
  assert.equal(withinSanityRange(1601, 1000), false);
});

test('collector skips within 20 hours and never selects over its call cap', async () => {
  const now = Date.parse('2026-12-08T10:00:00Z');
  let connected = false, wrote = false;
  const prior = { checkedAt: new Date(now - 60 * 60 * 1000).toISOString(), cursor: 0, exact: {} };
  const skipped = await collectPartPrices({ fixture: false, now, deals: [], read: async () => prior, write: async () => { wrote = true; }, clientFactory: async () => { connected = true; } });
  assert.equal(skipped, prior);
  assert.equal(connected, false);
  assert.equal(wrote, false);
  const targets = Array.from({ length: 125 }, (_, id) => ({ id }));
  assert.equal(PART_PRICE_CALL_CAP, 60);
  assert.equal(choosePartTargets(targets, 0).length, 60);
  assert.equal(choosePartTargets(targets, 60).length, 60);
});

test('fixture prices make a compact deal carry its comparison fields', () => {
  const live = livePriceShape({ checkedAt: '2026-12-08T00:00:00.000Z', exact: { gpu: { sample: { prices: [100, 110, 120], seen: 7, checkedAt: '2026-12-08T00:00:00.000Z' } } } });
  assert.equal(cheapestOffers(live.exact.gpu.sample.offers, Date.parse('2026-12-08T01:00:00Z')).length, 3);
  const d = compactDeal({ id: 'fixture', title: 'Sample gaming desktop', price: 1800, shipping: 0, score: 60, specs: {}, diyEstimate: { total: 2000, parts: [] } });
  assert.equal(d.vsDiy, -200);
  assert.equal(d.diyLive, 0);
});

test('built home page includes the parts comparison fields and plain English figure', () => {
  const html = fs.readFileSync('dist/pcs/index.html', 'utf8');
  assert.match(html, /data-vsdiy=/);
  assert.match(html, /compared with building it yourself|more than building it yourself/i);
});
