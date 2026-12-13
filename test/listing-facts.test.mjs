import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { extractListingFacts, FACTS_VERSION } from '../src/analysis/listing-facts.mjs';
import { parseSpecs } from '../src/analysis/specs.mjs';
import { fetchItemDetails } from '../src/sources/item-details.mjs';
import { selectDetailCandidates, pruneItemCache } from '../src/refresh-selection.mjs';
import { compactDeal } from '../src/analysis/compact-deal.mjs';
import { breakdown } from '../web/desk-render.js';

const description = async name => fs.readFile(`test/fixtures/descriptions/${name}.html`, 'utf8');

test('description facts cover components, precedence, warranty and entity decoding', async () => {
  const psu = extractListingFacts({ title: 'Gaming desktop Ryzen 7 7800X3D RTX 5070', description: await description('psu') });
  assert.equal(psu.psu.watts, 750); assert.equal(psu.psu.rating, 'Gold'); assert.equal(psu.psu.source, 'description');
  const decoy = extractListingFacts({ description: await description('decoy') });
  assert.equal(decoy.psu.watts, 650, 'recommended wattage must not become the installed unit');
  assert.equal(extractListingFacts({ description: await description('aio') }).cooler.size, 360);
  assert.equal(extractListingFacts({ description: await description('board') }).motherboard.chipset, 'B650');
  const ram = extractListingFacts({ description: await description('ram') }).ram;
  assert.deepEqual({ gb: ram.gb, type: ram.type, speed: ram.speed, sticks: ram.sticks }, { gb: 32, type: 'DDR5', speed: 6000, sticks: null });
  const storage = extractListingFacts({ description: await description('storage') }).storage;
  assert.deepEqual(storage.map(x => [x.gb, x.kind]), [[1000, 'nvme'], [2000, 'hdd']]);
  assert.equal(extractListingFacts({ description: await description('warranty') }).warrantyMonths.value, 36);
  assert.equal(extractListingFacts({ description: await description('entities') }).ram.speed, 6000);
  const preferred = extractListingFacts({ title: 'Gaming PC Ryzen 7 7800X3D RTX 5070', description: '<p>Ryzen 5 5600 RTX 4060</p>' });
  assert.equal(preferred.cpu.name, 'Ryzen 7 7800X3D'); assert.equal(preferred.cpu.source, 'title');
  const specs = parseSpecs({ title: 'Gaming PC Ryzen 7 7800X3D RTX 5070', facts: psu });
  assert.equal(specs.psu.watts, 750); assert.equal(specs.cpu.key, 'ryzen 7 7800x3d');
});

test('details cache stores extracted facts but never the description or member data', async () => {
  const item = { itemId: 'test-id', title: 'Gaming desktop', localizedAspects: [], description: '<p>PSU: 750W Gold</p>', seller: { username: 'private-member' } };
  const result = await fetchItemDetails([item.itemId], { cache: {}, env: { EBAY_CLIENT_ID: 'x', EBAY_CLIENT_SECRET: 'y' }, fetchImpl: async url => String(url).includes('oauth2/token')
    ? { ok: true, json: async () => ({ access_token: 'token' }) } : { ok: true, json: async () => item } });
  const json = JSON.stringify(result.cache);
  assert.equal(result.cache[item.itemId].facts.psu.watts, 750);
  assert.equal(result.cache[item.itemId].factsVersion, FACTS_VERSION);
  assert.doesNotMatch(json, /private-member|PSU: 750W Gold/);
});

test('detail selection prioritises passing listings, then eligible second chance, under budget; cache prunes after seven days', async () => {
  const now = new Date('2026-12-06T00:00:00Z');
  const passing = { itemId: 'kept', title: 'Gaming desktop Ryzen 7 7800X3D RTX 5070', price: { value: 2000, currency: 'AUD' }, condition: 'New', _fakeStore: 'Store', seller: { feedbackPercentage: 99, feedbackScore: 50 }, itemCreationDate: '2026-12-05' };
  const rescue = { itemId: 'rescue', title: 'Gaming desktop RTX 5070', price: { value: 2000, currency: 'AUD' }, condition: 'New', seller: { feedbackPercentage: '99.2%', feedbackScore: 1000 }, itemCreationDate: '2026-12-06' };
  const candidates = selectDetailCandidates([rescue, passing], {}, 1, now);
  assert.deepEqual(candidates.items.map(x => x.itemId), ['kept']);
  assert.equal(candidates.kept, 1); assert.equal(candidates.secondChance, 0);
  const calls = [];
  await fetchItemDetails(candidates.items.map(x => x.itemId), { cache: {}, env: { EBAY_CLIENT_ID: 'x', EBAY_CLIENT_SECRET: 'y' }, fetchImpl: async url => {
    if (String(url).includes('oauth2/token')) return { ok: true, json: async () => ({ access_token: 'token' }) };
    calls.push(String(url)); return { ok: true, json: async () => ({ itemId: 'kept', title: passing.title, description: '' }) };
  } });
  assert.equal(calls.length, 1); assert.match(calls[0], /\/item\/kept$/);
  const rescueOnly = selectDetailCandidates([rescue], {}, 2, now);
  assert.deepEqual(rescueOnly.items.map(x => x.itemId), ['rescue']); assert.equal(rescueOnly.kept, 1); // a vague listing is kept for the vague-specs tab
  assert.deepEqual(Object.keys(pruneItemCache({ keep: { lastSeen: '2026-12-01' }, old: { lastSeen: '2026-11-20' } }, new Set(), now)), ['keep']);
});

test('compact parts rows preserve stated flags and evidence source', () => {
  const d = compactDeal({ id: 'sample', title: 'Sample gaming desktop', price: 2000, gpu: 'RTX 5070', score: 50, specs: {}, diyEstimate: { total: 700, parts: [
    { part: 'Graphics card', name: 'RTX 5070', price: 500, stated: true, source: 'title', priceSource: 'live · eBay (new)' },
    { part: 'Processor', name: 'Not stated', price: 200, stated: false }
  ] } });
  assert.deepEqual(d.parts.map(x => x.length), [5, 5]);
  assert.deepEqual(d.parts.map(x => x[3]), [true, false]);
  assert.deepEqual(d.parts.map(x => x[4]), [true, false]);
  const html = breakdown(d, {}, { tab: 'parts' });
  assert.match(html, /Stated by the seller/);
  assert.match(html, /Not stated <span class="muted">— we used a typical \$200 part/);
});

test('M.2 drives survive sentence splitting, and a PSU brand is not read as the case', () => {
  const f = extractListingFacts({ title: 'Gaming PC RTX 5070 Ryzen 7 7800X3D', description: '<p>Storage: 1TB M.2 NVMe SSD. Power supply: Corsair RM750e 750W 80+ Gold. Cooler: 360mm AIO.</p>' });
  assert.equal(f.storage?.[0]?.gb, 1000);
  assert.equal(f.psu?.watts, 750);
  assert.equal(f.case, undefined);
  const g = extractListingFacts({ title: 'Gaming PC', description: 'Specs: 2TB M.2 SSD | Corsair 4000D Airflow case | Clock 3.5GHz.' });
  assert.equal(g.storage?.[0]?.gb, 2000);
  assert.match(g.case?.value || '', /4000D/);
});

test('a vague eBay RAM field keeps the type the title states', () => {
  const s = parseSpecs({ title: 'RTX 5060 Intel Core i5 12400F 32GB DDR5 RAM 512GB SSD Gaming PC', itemSpecifics: [{ name: 'RAM Size', value: '32 GB' }, { name: 'Processor', value: 'Intel Core i5 12th Gen.' }] });
  assert.equal(s.ram.type, 'DDR5');
  assert.equal(s.cpu.name, 'Core i5-12400F');
});

test('gaming laptops whose title does not name the graphics chip get a second chance at details', () => {
  const now = new Date('2026-12-09T00:00:00Z');
  const seller = { feedbackPercentage: '99.5', feedbackScore: 900 };
  const unnamed = { itemId: 'v1|lap1|0', title: 'ASUS TUF Gaming F15 i7-12700H 16GB 512GB 144Hz Laptop', price: { value: 1500, currency: 'AUD' }, condition: 'New', seller, itemCreationDate: '2026-12-08', _rigwatchCategory: 'laptop' };
  const office = { itemId: 'v1|lap2|0', title: 'HP 250 G9 i5 8GB 256GB Laptop', price: { value: 700, currency: 'AUD' }, condition: 'New', seller, itemCreationDate: '2026-12-08', _rigwatchCategory: 'laptop' };
  const picked = selectDetailCandidates([unnamed, office], {}, 5, now, { laptop: true });
  assert.deepEqual(picked.items.map(x => x.itemId), ['v1|lap1|0']);
  assert.equal(picked.secondChance, 1); assert.equal(picked.calls, 1);
  assert.equal(selectDetailCandidates([unnamed], {}, 5, now).items.length, 0, 'the desktop pass never spends requests on laptops');
});

test('listing details are read 20 at a time, with descriptions, and fall back to one at a time if the batch call fails', async () => {
  const ids = Array.from({ length: 25 }, (_, i) => `v1|${100 + i}|0`);
  const urls = [];
  const env = { EBAY_CLIENT_ID: 'x', EBAY_CLIENT_SECRET: 'y' };
  const token = { ok: true, json: async () => ({ access_token: 'token' }) };
  const result = await fetchItemDetails(ids, { cache: {}, env, fetchImpl: async url => {
    if (String(url).includes('oauth2/token')) return token;
    urls.push(String(url));
    const asked = new URL(url).searchParams.get('item_ids')?.split(',') || [decodeURIComponent(String(url).split('/item/')[1])];
    return { ok: true, json: async () => asked.length > 1
      ? { items: asked.map(id => ({ itemId: id, title: 'Custom Built Desktop PC', localizedAspects: [{ name: 'GPU', value: 'NVIDIA GeForce RTX 3090' }] })), commonDescriptions: [{ description: 'Ryzen 9 5900X, RTX 3090, 32GB DDR4, 2TB NVMe', itemIds: asked }] }
      : { itemId: asked[0], title: 'Custom Built Desktop PC', description: 'RTX 3090' } };
  } });
  assert.equal(urls.length, 2, '25 listings take 2 requests');
  assert.match(urls[0], /item_ids=/);
  assert.equal(result.fetched, 25);
  assert.equal(result.cache[ids[0]].localizedAspects[0].value, 'NVIDIA GeForce RTX 3090');
  assert.equal(JSON.stringify(result.cache).includes('Ryzen 9 5900X, RTX 3090'), false, 'descriptions are read for parts but never stored');
  const single = [];
  await fetchItemDetails(ids.slice(0, 3), { cache: {}, env, fetchImpl: async url => {
    if (String(url).includes('oauth2/token')) return token;
    single.push(String(url));
    if (String(url).includes('item_ids=')) return { ok: false, json: async () => ({}) };
    return { ok: true, json: async () => ({ itemId: decodeURIComponent(String(url).split('/item/')[1]), title: 'PC' }) };
  } });
  assert.equal(single.length, 4, 'one failed batch call, then three single calls');
});

test('lower-rated sellers\' vague desktops get their details read after the normal listings', () => {
  const now = new Date('2026-12-09T00:00:00Z');
  const good = { feedbackPercentage: '99.5', feedbackScore: 900 }, fresh = { feedbackPercentage: '100', feedbackScore: 2 };
  const normal = { itemId: 'v1|d1|0', title: 'Gaming PC Ryzen 7 7800X3D RTX 4070 Super 32GB', price: { value: 2500, currency: 'AUD' }, condition: 'New', seller: good, itemCreationDate: '2026-12-08' };
  const vague = { itemId: 'v1|d2|0', title: 'Aftershock PC - Custom Built Desktop PC', price: { value: 2500, currency: 'AUD' }, condition: 'Used', seller: fresh, itemCreationDate: '2026-12-08' };
  const named = { itemId: 'v1|d3|0', title: 'Gaming PC Ryzen 5 5600 RTX 3060 16GB', price: { value: 900, currency: 'AUD' }, condition: 'Used', seller: fresh, itemCreationDate: '2026-12-08' };
  const picked = selectDetailCandidates([vague, named, normal], {}, 5, now);
  assert.deepEqual(picked.items.map(x => x.itemId), ['v1|d1|0', 'v1|d2|0']);
  assert.equal(picked.lowRated, 1);
});
