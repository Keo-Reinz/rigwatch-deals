import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreDeals } from '../src/scorer.mjs';
import { compactDeal } from '../src/desk-data.mjs';
import { budgetPage } from '../src/render.mjs';
import { breakdown, offerPrice } from '../web/desk-render.js';
import { selectPcGuide } from '../src/analysis/pc-guide.mjs';

test('a $1480 listing with $60 delivery is outside the $1500 budget', () => {
  const item = { id: 'sample', title: 'Gaming PC Ryzen 7 7700 RTX 5070 32GB DDR5 1TB SSD', price: 1480, gpu: 'RTX 5070', shipping: 60 };
  const [scored] = scoreDeals([item]);
  const d = compactDeal(scored);
  assert.equal(scored.medianPrice, 1540);
  assert.equal(d.p, 1540);
  assert.equal(d.base, 1480);
  assert.equal(offerPrice(d), '$1,540');
  assert.equal(offerPrice(compactDeal({ ...item, shipping: null })), '$1,480 plus delivery');
  const html = breakdown(d, { byId: {} });
  assert.match(html, /1,540/);
  assert.doesNotMatch(html, /1,600/);
  assert.ok(!budgetPage({ items: [item] }, 'Under $1500', 0, 1500, 'https://example.org', 'under').includes(item.title));
  assert.deepEqual(selectPcGuide([{ price: d.p, perf: d.gp }], { budget: 1500 }), []);
});
