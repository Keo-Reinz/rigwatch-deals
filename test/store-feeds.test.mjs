import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { feedText, feedRows, parseDelimited, allowedUrl, skipReason } from '../src/sources/store-feeds.mjs';
import { retailListings, scoreRetail } from '../src/refresh-retail.mjs';
import { normaliseItem } from '../src/normalise.mjs';
import { scoreDeals } from '../src/scorer.mjs';
import { compactDeals } from '../src/desk-data.mjs';

const stores = JSON.parse(fs.readFileSync(new URL('../config/stores.json', import.meta.url), 'utf8')).stores;
const pccg = stores.find(s => s.id === 'pccg');
const csv = fs.readFileSync(new URL('./fixtures/store-feed-sample.csv', import.meta.url), 'utf8');
const now = new Date('2026-12-09T00:00:00Z');

test('feeds are read as plain, gzip or tab-separated text', () => {
  assert.equal(feedRows(feedText(Buffer.from(csv))).length, 6);
  assert.equal(feedRows(feedText(zlib.gzipSync(csv))).length, 6);
  const tsv = parseDelimited('product_name\tsearch_price\n"Gaming PC, RTX 5070"\t1999\n');
  assert.deepEqual(tsv, [{ product_name: 'Gaming PC, RTX 5070', search_price: '1999' }]);
  const quoted = feedRows(csv)[1];
  assert.match(quoted.product_name, /15\.6" Gaming Laptop/);
});

test('only in-stock gaming PCs and laptops with a graphics card and a store link are kept', () => {
  const rows = feedRows(csv);
  assert.equal(skipReason(rows[2]), 'not a PC');
  assert.equal(skipReason(rows[3]), 'out of stock');
  assert.equal(skipReason(rows[5]), 'no graphics card named');
  const { items, why } = retailListings(rows, pccg, now);
  assert.deepEqual(items.map(i => i.title.slice(0, 18)).sort(), ['Sample 15.6" Gamin', 'Sample Gaming PC R']);
  assert.equal(why['link not on the store domain'], 1);
  for (const item of items) {
    assert.equal(item.retail, 'pccg');
    assert.equal(item.store, 'PC Case Gear');
    assert.match(item.url, /^https:\/\/www\.awin1\.com\//);
    assert.match(item.image, /^https:\/\/images\.productserve\.com\//);
    assert.equal(JSON.stringify(item).includes('850W Gold PSU, Windows'), false, 'feed description text is never stored');
  }
  const desktop = items.find(i => i.section === 'full');
  assert.equal(desktop.gpu, 'RTX 5070');
  assert.equal(items.find(i => i.title.includes('Laptop')).section, 'laptop');
});

test('links and photos must be https on the store\'s own domains', () => {
  assert.equal(allowedUrl('http://www.awin1.com/x', pccg.linkHosts), '');
  assert.equal(allowedUrl('https://awin1.com.evil.example/x', pccg.linkHosts), '');
  assert.equal(allowedUrl('javascript:alert(1)', pccg.linkHosts), '');
  assert.ok(allowedUrl('https://www.awin1.com/pclick.php?p=1', pccg.linkHosts));
});

test('store PCs are scored against eBay PCs without changing eBay scores', () => {
  const reliable = { feedbackPercentage: '99.5', feedbackScore: 900 };
  const ebay = [1900, 2300, 2700].map((price, n) => normaliseItem({ itemId: `v1|50${n}|0`, title: `Gaming PC Ryzen 7 7700 RTX 5070 32GB DDR5 1TB SSD model ${n}`, price: { value: price, currency: 'AUD' }, condition: 'Brand New', seller: reliable }, now));
  const ebayScored = scoreDeals(ebay, [], now);
  const { items } = retailListings(feedRows(csv), pccg, now);
  const scored = scoreRetail(items, ebayScored, [], now);
  assert.ok(scored.length >= 1 && scored.every(i => i.retail));
  assert.ok(scored.find(i => i.gpu === 'RTX 5070').score > 0);
  assert.deepEqual(scoreDeals(ebay, [], now).map(i => i.score), ebayScored.map(i => i.score));
  const compact = compactDeals(scored, []);
  assert.equal(compact[0].seller, 'PC Case Gear');
});

test('the old Retailers route redirects to the main catalog', () => {
  const html = fs.readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
  assert.equal(html.includes('href="/retailers/"'), false);
  assert.equal(fs.existsSync(new URL('../dist/retailers/index.html', import.meta.url)), false);
  assert.match(fs.readFileSync(new URL('../dist/_redirects', import.meta.url), 'utf8'), /^\/retailers\/ \/pcs\/#all 301/m);
});
