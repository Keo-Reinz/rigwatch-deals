import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { findGpu, findLaptopGpu } from '../src/analysis/specs.mjs';
import { normaliseItem, normaliseItems } from '../src/normalise.mjs';
import { scoreDeals } from '../src/scorer.mjs';
import { compactDeals } from '../src/desk-data.mjs';
import { listDesk } from '../src/desk-page.mjs';

const laptopFixture = JSON.parse(fs.readFileSync(new URL('../fixtures/laptops-search.json', import.meta.url), 'utf8'));
const desktopFixture = JSON.parse(fs.readFileSync(new URL('../fixtures/ebay-search.json', import.meta.url), 'utf8'));
const desktop = desktopFixture.itemSummaries.find(x => /RTX 5060/.test(x.title) && /gaming pc/i.test(x.title));

test('mobile graphics stay separate from desktop cards', () => {
  const mobile = findLaptopGpu('RTX 4060 Laptop GPU');
  assert.equal(mobile.name, 'RTX 4060 Laptop GPU');
  assert.equal(mobile.perf, 51);
  const generic = findGpu('RTX 4060 Laptop');
  assert.equal(generic.key, null);
  assert.equal(generic.mobile, true);
  assert.equal(findGpu('RTX 4060').key, 'rtx 4060');
});

test('laptop exclusions and stated screen details are parsed', () => {
  const now = new Date('2026-12-08T00:00:00Z');
  const rows = normaliseItems(laptopFixture.itemSummaries, now);
  assert.equal(rows.length, 2);
  assert.ok(rows.every(x => x.section === 'laptop'));
  assert.equal(rows[0].specs.laptop.screenInches, 15.6);
  assert.equal(rows[0].specs.laptop.refreshHz, 165);
  for (const title of [
    'Gaming laptop RTX 4060 16GB Chromebook',
    'Gaming laptop RTX 4060 broken for parts',
    'Office laptop Intel Core i5 16GB',
    'Gaming laptop GT 1030 16GB'
  ]) {
    const result = normaliseItem({ ...laptopFixture.itemSummaries[0], itemId: `excluded-${title}`, title });
    assert.equal(result.excluded, true, title);
  }
});

test('laptops score within new or used same-chip groups and leave desktop scores alone', () => {
  const now = new Date('2026-12-08T00:00:00Z');
  const laptops = normaliseItems(laptopFixture.itemSummaries, now);
  const used = { ...laptopFixture.itemSummaries[0], itemId: 'fixture-used-laptop', price: { value: '900', currency: 'AUD' }, condition: 'Used', conditionId: '3000' };
  const usedRow = normaliseItem(used, now);
  assert.equal(usedRow.section, 'laptop');
  const desktopRow = normaliseItem(desktop, now);
  const baseline = scoreDeals([desktopRow], [], now)[0];
  const combined = scoreDeals([desktopRow, ...laptops, usedRow], [], now);
  const sameDesktop = combined.find(x => x.id === desktopRow.id);
  assert.equal(sameDesktop.score, baseline.score);
  assert.equal(sameDesktop.medianPrice, baseline.medianPrice);
  const newLaptop = combined.find(x => x.id === laptops[0].id);
  const usedLaptop = combined.find(x => x.id === usedRow.id);
  assert.equal(newLaptop.medianPrice, laptops[0].price);
  assert.equal(usedLaptop.medianPrice, 900);
  assert.equal(newLaptop.diyEstimate, null);
});

test('fixture laptops render the laptop list and same-chip Specs panel', () => {
  const rows = scoreDeals(normaliseItems(laptopFixture.itemSummaries, new Date('2026-12-08T00:00:00Z')));
  const deals = compactDeals(rows, [], 'laptop');
  assert.equal(deals.length, 2);
  const html = listDesk({ title: 'Gaming laptop deals', heading: 'Gaming laptops', label: 'gaming laptop', intro: 'Laptop deals.', list: deals, deals, summary: { refreshedAt: null }, base: 'https://example.test', path: '/laptops/' });
  assert.match(html, /data-laptop-filter="gpu"/);
  assert.match(html, /data-laptop-filter="screen"/);
  assert.match(html, /Gaming laptops/);
  assert.ok(deals.every(x => x.sec === 'laptop'));
});
test('a desktop listed in the laptop category is treated as a desktop', () => {
  const base = laptopFixture.itemSummaries[0];
  const desk = normaliseItem({ ...base, title: 'G5 Intel i5 14600K GeForce RTX 5060 Ti 16G Gaming PC 60698', _rigwatchCategory: 'laptop' }, new Date());
  assert.notEqual(desk.section, 'laptop');
  const lap = normaliseItem({ ...base, _rigwatchCategory: 'laptop' }, new Date());
  assert.equal(lap.section, 'laptop');
});

test('laptop memory and storage packed into the title are read', () => {
  const base = { ...laptopFixture.itemSummaries[0], itemSpecifics: [] };
  const a = normaliseItem({ ...base, itemId: 'pack-1', title: 'Gigabyte GAMING A16 3VH 16" Ryzen 7 16GB/512GB RTX 5060 Gaming Laptop' });
  assert.equal(a.excluded, false);
  assert.equal(a.specs.ram.gb, 16);
  assert.equal(a.specs.storageTotalGB, 512);
  const b = normaliseItem({ ...base, itemId: 'pack-2', title: 'ASUS TUF Gaming Laptop RTX 4060 8GB 16GB DDR5 1TB SSD' });
  assert.equal(b.specs.ram.gb, 16);
  assert.equal(b.specs.storageTotalGB, 1000);
});

test('laptop graphics are read in any common spelling, and workstation or built-in chips are not', async () => {
  const { findLaptopGpu } = await import('../src/analysis/specs.mjs');
  const name = t => findLaptopGpu(t)?.name || null;
  assert.equal(name('ASUS TUF Gaming i7 RTX3050TI 16GB 512GB'), 'RTX 3050 Ti Laptop GPU');
  assert.equal(name('MSI GF63 GeForce GTX 1650 Ti 8GB'), 'GTX 1650 Ti Laptop GPU');
  assert.equal(name('Lenovo Legion GTX1660Ti 144Hz'), 'GTX 1660 Ti Laptop GPU');
  assert.equal(name('Acer Nitro RTX 2050 15.6"'), 'RTX 2050 Laptop GPU');
  assert.equal(name('ROG Strix RTX 3080 Ti 32GB'), 'RTX 3080 Ti Laptop GPU');
  assert.equal(name('Gaming Laptop RTX 4070 Super 16GB'), 'RTX 4070 Laptop GPU');
  assert.equal(name('Legion Pro RTX 5070 Ti 32GB'), 'RTX 5070 Ti Laptop GPU');
  assert.equal(name('ASUS TUF Radeon RX 6800M'), 'RX 6800M');
  assert.equal(name('Intel Arc A370M laptop'), 'Arc A370M');
  assert.equal(name('Dell Precision RTX A2000 workstation'), null);
  assert.equal(name('ThinkPad P1 RTX 2000 Ada'), null);
  assert.equal(name('HP laptop Radeon 860M Ryzen AI'), null);
  assert.equal(findLaptopGpu('RTX 3050 Ti laptop').key, 'laptop:rtx 3050 ti laptop gpu');
});
