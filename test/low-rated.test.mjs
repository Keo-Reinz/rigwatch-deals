import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { normaliseItem } from '../src/normalise.mjs';
import { scoreDeals, scoreAlongside } from '../src/scorer.mjs';
import { lowRatedListings, lowRatedRisk } from '../src/low-rated.mjs';
import { compactDeals } from '../src/desk-data.mjs';
import { renderCards, renderTable } from '../web/catalog.js';
import { dealDesk } from '../src/desk-page.mjs';

const now = new Date('2026-12-09T00:00:00Z');
const raw = (n, title, price, seller) => ({ itemId: `v1|90${n}|0`, title, price: { value: price, currency: 'AUD' }, condition: 'Brand New', seller });
const reliable = { feedbackPercentage: '99.5', feedbackScore: 900 };
const weak = { feedbackPercentage: '93', feedbackScore: 12 };
const pool = [
  raw(1, 'Gaming PC Ryzen 7 7700 RTX 5070 32GB DDR5 1TB SSD model a', 2000, reliable),
  raw(2, 'Gaming PC Ryzen 7 7700 RTX 5070 32GB DDR5 1TB SSD model b', 2400, reliable),
  raw(3, 'Gaming PC Ryzen 7 7700 RTX 5070 32GB DDR5 1TB SSD model c', 2800, reliable),
  raw(4, 'Gaming PC Ryzen 5 7600 RTX 5070 32GB DDR5 1TB SSD weak seller', 2200, weak),
  raw(5, 'INTEL CORE i5 2400 DESKTOP GAMING PC GT 1030', 500, weak) // old CPU as well: never shown
];

test('only listings whose sole problem is the seller rule become lower-rated listings', () => {
  const kept = pool.map(r => normaliseItem(r, now)).filter(i => !i.excluded);
  const low = lowRatedListings(pool, kept, now);
  assert.equal(low.length, 1);
  assert.equal(low[0].lowRated, true);
  assert.equal(low[0].excluded, false);
  assert.equal(low[0].sellerFeedbackPercentage, 93);
  assert.equal(lowRatedListings(pool, [...kept, ...low], now).length, 0, 'repeats are removed');
});

test('lower-rated listings are scored without changing the main scores', () => {
  const kept = pool.map(r => normaliseItem(r, now)).filter(i => !i.excluded);
  const main = scoreDeals(kept, [], now);
  const low = scoreAlongside(lowRatedListings(pool, kept, now), main, [], now);
  assert.equal(low.length, 1);
  assert.ok(low[0].score > 0);
  assert.deepEqual(scoreDeals(kept, [], now).map(i => i.score), main.map(i => i.score));
});

test('risk notices are available as a secondary warning', () => {
  assert.deepEqual(lowRatedRisk({ price: 2000, sellerRatings: 12, checkThis: [] }), []);
  assert.equal(lowRatedRisk({ price: 900, sellerRatings: 50, checkThis: ['Price is far below this GPU tier’s observed median; check this listing carefully.'] })[0][0], 'Price far below similar PCs');
  assert.equal(lowRatedRisk({ price: 3200, sellerRatings: 2, checkThis: [] })[0][0], 'New seller, expensive PC');
  assert.deepEqual(lowRatedRisk({ price: 1800, sellerRatings: 0, checkThis: [] }), []);
});

test('lower-rated cards are marked, and their pages carry a warning and stay out of Google', () => {
  const kept = pool.map(r => normaliseItem(r, now)).filter(i => !i.excluded);
  const low = scoreAlongside(lowRatedListings(pool, kept, now), scoreDeals(kept, [], now), [], now);
  const d = { ...compactDeals(low, [])[0], seller: 'Lower-rated seller', lr: 1, chk: ['One or more key parts are not stated; check this with the seller.'] };
  const html = renderCards([d], [d]);
  assert.doesNotMatch(html, /data-table-row/);
  assert.match(html, /data-lr="1" data-spct="93" data-scount="12"/);
  assert.match(html, /Lower-rated seller/);
  assert.match(renderTable([d], false), /<tr data-table-row[^>]*data-lr="1"/);
  const page = dealDesk(d, [d], { refreshedAt: now.toISOString() }, 'https://rigwatchdeals.com.au');
  assert.match(page, /<meta name="robots" content="noindex">/);
  assert.match(page, /class="lr-alert"/);
  assert.match(page, /pay only through eBay checkout/i);
  assert.doesNotMatch(page, /One or more key parts are not stated|class="buy-bar"|data-watch=/);
  assert.ok(!page.includes(d.t));
  assert.match(page, /data-lr-detail/);
});

test('the built site only offers the switch when there are lower-rated listings, and keeps them out of the sitemap', () => {
  const dist = new URL('../dist/', import.meta.url);
  const home = fs.readFileSync(new URL('pcs/index.html', dist), 'utf8'); // the PC catalog (the old home page)
  const sitemap = fs.readFileSync(new URL('sitemap.xml', dist), 'utf8');
  const file = new URL('desk-lowrated.json', dist);
  if (!fs.existsSync(file)) { assert.equal(home.includes('id="lrSwitch"'), false); return; }
  const list = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(home.includes('id="lrSwitch"'), list.length > 0);
  for (const d of list) assert.equal(sitemap.includes(`/deal/${d.slug}/`), false);
  assert.equal(home.includes('data-lr="1"'), false, 'lower-rated cards are not in the page until switched on');
});
