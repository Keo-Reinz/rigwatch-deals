import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { parseSpecs } from '../src/analysis/specs.mjs';
import { analyseDeal, gameScore } from '../src/analysis/analysis.mjs';
import { partQuality } from '../src/analysis/part-quality.mjs';
import { scamCheck } from '../src/analysis/scam-check.mjs';
import { newPcComparison } from '../src/analysis/condition-checks.mjs';
import { performanceHint } from '../src/analysis/performance.mjs';
import { selectPcGuide } from '../src/analysis/pc-guide.mjs';
import { fetchItemDetails } from '../src/sources/item-details.mjs';
import { scoreDeals } from '../src/scorer.mjs';
import { parseCommand } from '../web/smart-search.js';
import { normaliseItem } from '../src/normalise.mjs';

const details = JSON.parse(await fs.readFile('test/fixtures/item-details.json', 'utf8'));
const now = new Date('2026-12-05T23:00:00Z');
const committed = JSON.parse(await fs.readFile('data/deals.json', 'utf8'));
const history = JSON.parse(await fs.readFile('data/history.json', 'utf8'));

test('ported parser reads eBay item specifics and title parts', () => {
  const specs = parseSpecs({ ...details, itemSpecifics: details.localizedAspects, title: 'Ryzen 7 7800X3D RTX 5070 32GB (2x16GB) DDR5 2TB NVMe SSD B650 motherboard 750W Gold 3 years warranty' });
  assert.equal(specs.gpu.key, 'rtx 5070');
  assert.equal(specs.cpu.key, 'ryzen 7 7800x3d');
  assert.equal(specs.ram.gb, 32);
  assert.equal(specs.storageTotalGB, 2000);
  assert.equal(specs.storage[0].kind, 'nvme');
  assert.equal(specs.psu.watts, 750);
  assert.equal(specs.motherboard.chipset, 'B650');
  assert.equal(specs.warrantyYears, 3);
  assert.equal(specs.condition, 'new');
});

test('game score, reference parts estimate, reasons, part quality, cautions and 4K guidance are available', () => {
  const specs = parseSpecs({ title: 'Ryzen 7 7800X3D RTX 5070 16GB RAM 1TB HDD single channel' });
  const analysis = analyseDeal({ title: 'Gaming PC RTX 5070', price: 1900, specs }, 2400);
  assert.ok(gameScore(specs) > 0);
  assert.ok(analysis.diyEstimate.total > 0);
  assert.ok(analysis.reasons.length >= 1);
  assert.ok(partQuality(specs).length >= 1);
  assert.ok(scamCheck({ title: 'Gaming PC RTX 5070', price: 900, specs }, 2400).some(x => /check this/i.test(x)));
  assert.match(performanceHint(specs), /4K/);
});

test('more expensive similar PCs score lower on value', () => {
  const low = { id: 'low', title: 'Ryzen 7 9800X3D RTX 5070 32GB RAM 1TB NVMe SSD', gpu: 'RTX 5070', price: 2200, checkedAt: now.toISOString() };
  const high = { ...low, id: 'high', price: 5299 };
  const ranked = scoreDeals([high, low], [], now);
  assert.ok(ranked.find(x => x.id === 'low').score > ranked.find(x => x.id === 'high').score);
});

test('committed data ranking has sane top deals and complete reasons and DIY estimates', () => {
  const ranked = scoreDeals(committed.items, history, new Date(committed.refreshedAt));
  const topSix = ranked.slice(0, 6);
  assert.ok(topSix.every(item => item.price <= item.medianPrice * 1.4), 'top six should not be over 40% above their tier median');
  assert.ok(ranked.every(item => item.reasons?.length >= 1), 'each deal needs at least one reason');
  assert.ok(ranked.filter(item => item.section !== 'laptop' && item.specs.gpu && item.specs.cpu).every(item => item.diyEstimate?.total > 0), 'known CPU and GPU need a parts estimate (laptops have none)');
  assert.ok(ranked.slice(0, 6).every(item => item.score <= 100));
});

test('condition comparison and guide picks keep their downside context', () => {
  const used = { id: 'used', price: 1800, specs: parseSpecs({ title: 'Ryzen 7 9800X3D RTX 5070', condition: 'used' }) };
  const fresh = { id: 'fresh', price: 2000, specs: { ...used.specs, condition: 'new' } };
  assert.ok(newPcComparison(used, [fresh]));
  const picks = selectPcGuide([fresh, { ...fresh, id: 'next', price: 1900 }], { budget: 2500, resolution: '1440p' });
  assert.ok(picks.some(item => item.label === 'Best value'));
  assert.ok(picks.every(item => item.downside));
});

test('smart search extracts GPU, budget and RAM filters', () => {
  const { filters } = parseCommand('rtx 5070 under 2000 32gb', { gpus: [{ key: 'rtx 5070' }] });
  assert.equal(filters.priceMax, 2000);
  assert.equal(filters.minRam, 32);
  assert.ok(filters.gpus?.includes('rtx 5070'));
});

test('Browse listing photos are restricted to eBay images and shipping is normalized', async () => {
  const photo = JSON.parse((await fs.readFile('test/fixtures/image-item.json', 'utf8')).replace(/^\uFEFF/, ''));
  const item = normaliseItem(photo, now);
  assert.equal(item.image, 'https://i.ebayimg.com/images/g/example/s-l500.jpg');
  assert.equal(item.shipping, 0);
  assert.equal(normaliseItem({ ...photo, image: { imageUrl: 'https://example.com/photo.jpg' } }, now).image, null);
});

test('item details stay inert without keys and only listing fields enter the cache', async () => {
  let called = false;
  const safe = await fetchItemDetails([details.itemId], { cache: {}, env: {}, fetchImpl: async () => { called = true; throw new Error('unexpected request'); } });
  assert.equal(called, false);
  assert.equal(safe.fetched, 0);
  const result = await fetchItemDetails([details.itemId], { cache: {}, env: { EBAY_CLIENT_ID: 'fixture', EBAY_CLIENT_SECRET: 'fixture' }, fetchImpl: async url => {
    if (String(url).includes('oauth2/token')) return { ok: true, json: async () => ({ access_token: 'fixture-token' }) };
    return { ok: true, json: async () => details };
  } });
  assert.equal(result.fetched, 1);
  assert.equal(result.cache[details.itemId].title, details.title);
  assert.doesNotMatch(JSON.stringify(result.cache), /must-not-be-cached|seller/i);
});

test('public data and build do not expose raw seller fields or unsupported few-rating claims', async () => {
  const deny = /"(?:sellerFeedback|sellerFeedbackCount|sellerUsername|sellerUserName|sellerId|sellerName)"\s*:/i;
  for (const file of ['data/deals.json', 'data/history.json', 'data/items-cache.json', 'dist/deals.json', 'dist/desk.json']) {
    const body = await fs.readFile(file, 'utf8');
    assert.doesNotMatch(body, deny, file);
    assert.doesNotMatch(body, /Seller has few ratings/i, file);
  }
});

test('v6 home build includes compact deal data and server-rendered sections and cards', async () => {
  const browserData = JSON.parse(await fs.readFile('dist/deals.json', 'utf8'));
  const html = await fs.readFile('dist/pcs/index.html', 'utf8');
  assert.ok(browserData.length > 0);
  // Size grows with the number of listings, so cap each PC rather than the whole file.
  assert.ok(Buffer.byteLength(JSON.stringify(browserData)) / browserData.length < 4 * 1024);
  assert.ok(browserData.every(item => typeof item.slug === 'string' && 'image' in item && 'shipping' in item && Array.isArray(item.priceHistory)));
  assert.match(html, /Deal radar/);
  assert.match(html, /aria-label="Deal radar\./);
  const desk = JSON.parse(await fs.readFile('dist/desk.json', 'utf8'));
  assert.ok(desk.length > 0 && Buffer.byteLength(JSON.stringify(desk)) / desk.length < 3 * 1024); // grows with the number of listings, so cap each PC; Cloudflare serves it compressed
  assert.ok(desk.every(d => d.slug && Array.isArray(d.q) && Array.isArray(d.games) && Array.isArray(d.hist)));
  // Photos come from eBay, or from a store website's approved image hosts (stores with photos turned off have none).
  const storeHosts = JSON.parse(await fs.readFile('config/store-pages.json', 'utf8')).stores.filter(s => s.enabled && s.photos).flatMap(s => s.imageHosts || []);
  assert.ok(desk.every(d => !d.img || d.img.startsWith('https://i.ebayimg.com/') || storeHosts.some(h => { const host = new URL(d.img).hostname; return host === h || host.endsWith('.' + h); })));
  assert.match(html, /Full breakdown/);
  assert.match(html, /rel="sponsored nofollow noopener"/);
  assert.match(html, /<article class="card deal-card"/);
  const sectionOrder = ['id="hero"', 'id="picks"', 'id="all"', 'id="board"', 'id="score"'].map(mark => html.indexOf(mark));
  assert.ok(sectionOrder.every((n, i) => n >= 0 && (i === 0 || n > sectionOrder[i - 1])), 'home sections render in the requested order');
  assert.match(html, /Affiliate disclosure:/);
  assert.match(html, /data-band="Excellent"/);
  assert.match(html, /data-view="table"/);
  assert.match(html, /data-step="-1"/);
  assert.match(html, /<footer class="foot"[\s\S]*?<span id="bigWord">RIGWATCH<\/span>/);
  assert.equal([...html.matchAll(/class="step"/g)].length, 4, 'the score story has four server-rendered steps');
  const renderedCards = [...html.matchAll(/<article\b[^>]*\bdata-deal(?:\s|=)[^>]*>/g)].map(([tag]) => tag);
  const usedDesk = JSON.parse(await fs.readFile('dist/desk-used.json', 'utf8'));
  assert.equal(renderedCards.length, desk.filter(d => d.sec !== 'laptop').length + usedDesk.length, 'every compact desktop deal remains in the home HTML (laptops have their own pages)');
  assert.ok(renderedCards.filter(tag => !/\shidden(?:\s|=|>)/.test(tag)).length <= 25, 'at most 25 cards are initially visible');
  assert.ok(renderedCards.some(tag => /\shidden(?:\s|=|>)/.test(tag)), 'cards after the first page are server-rendered hidden');
  assert.ok(await fs.stat('dist/vendor/gsap.min.js'));
  assert.ok(await fs.stat('dist/vendor/ScrollTrigger.min.js'));
  assert.ok(await fs.stat('dist/vendor/lenis.min.js'));
  for (const [tag] of html.matchAll(/<a [^>]*href="https:\/\/www\.ebay[^"]*"[^>]*>/g)) assert.match(tag, /rel="sponsored nofollow noopener"/);
  const page = await fs.readFile('dist/deal/' + desk[0].slug + '/index.html', 'utf8');
  for (const id of ['overview', 'parts', 'history']) assert.match(page, new RegExp(`id="${id}"`));
});
