import test from 'node:test';
import assert from 'node:assert/strict';
import { normaliseItem } from '../src/normalise.mjs';
import { compactDeals, compactExtras } from '../src/desk-data.mjs';
import { scoreDeals } from '../src/scorer.mjs';
import { findCpu } from '../src/analysis/specs.mjs';
import { gpuCatalog, seriesOf } from '../src/home-deck.mjs';

const reliable = { feedbackPercentage: '99.5', feedbackScore: 900 };
const item = (title, extra = {}) => normaliseItem({ itemId: 'v1|' + title.length + '|0', title, price: { value: 1500, currency: 'AUD' }, condition: 'Brand New', seller: reliable, ...extra });

test('listings sort into full specs, no graphics card and vague specs; all need a reliable seller', () => {
  assert.equal(item('Gaming PC Ryzen 7 7800X3D RTX 5070 32GB DDR5 1TB').section, 'full');
  const mini = item('GMKtec Mini PC Ryzen 9 8945HS 32GB DDR5 1TB', { itemSpecifics: [{ name: 'GPU', value: 'AMD Radeon 780M' }], price: { value: 700, currency: 'AUD' } });
  assert.equal(mini.section, 'nogpu'); assert.equal(mini.igpu, 'Radeon 780M'); assert.equal(mini.excluded, false);
  assert.equal(item('Intel Core i7 12 Cores NVIDIA 16GB DDR5 Ram 1TB SSD Desktop Gaming PC', { itemSpecifics: [{ name: 'GPU', value: 'Dedicated Graphics' }] }).section, 'vague');
  assert.equal(item('Gaming PC Intel Core i7 RTX 5060 16GB').section, 'full'); // a processor family with a 2020-or-newer card counts as stated
  assert.equal(item('Intel Core i7 Gaming PC nVidia GTX 1060 16GB RAM').section, 'vague'); // with an older card, the processor could be any age
  assert.ok(item('Mini PC Intel N150 16GB 512GB Gaming Computer').excludeReasons.includes('low-power CPU'));
  assert.ok(item('INTEL CORE i5 2400 DESKTOP GAMING PC GT 1030').excludeReasons.includes('old CPU'));
  assert.ok(item('Gaming PC Ryzen 7 7800X3D RTX 5070', { seller: { feedbackPercentage: '97', feedbackScore: 900 } }).excludeReasons.includes('seller below threshold'));
});

test('unscored tabs never reach the scored list, picks or radar data', () => {
  const now = new Date('2026-12-07T00:00:00Z');
  const items = scoreDeals([
    item('Gaming PC Ryzen 7 7800X3D RTX 5070 32GB DDR5 1TB SSD'),
    item('Mini PC Ryzen 7 7840HS 32GB DDR5 1TB SSD', { itemSpecifics: [{ name: 'GPU', value: 'AMD Radeon 780M' }], price: { value: 800, currency: 'AUD' } }),
    item('Gaming PC Intel Core i7 GeForce 32GB RAM 1TB SSD')
  ], [], now);
  const full = compactDeals(items), extras = compactExtras(items);
  assert.equal(full.length, 1); assert.ok(full.every(d => !d.sec));
  assert.deepEqual(extras.map(d => d.sec).sort(), ['nogpu', 'vague']);
  assert.ok(extras.every(d => d.rs === null && d.sc === 0));
  assert.match(extras.find(d => d.sec === 'vague').g, /NVIDIA graphics, model not named/);
});

test('bare processor names are read', () => {
  assert.equal(findCpu('gaming pc 14700kf /rx7900xtx').name, 'Core i7-14700KF');
  assert.equal(findCpu('Thermaltake Retro AIR - AMD 7500F / RTX 5060').name, 'Ryzen 5 7500F');
  assert.equal(findCpu('Genesis V5 - AMD 5600 / RTX 5060 / B550M').name, 'Ryzen 5 5600');
  assert.equal(findCpu('AMD 7600 XT gaming PC'), null);
});

test('graphics picker lists every model in a series, even with no PCs', () => {
  assert.equal(seriesOf('RTX 5070 Ti'), 'RTX 50 series'); assert.equal(seriesOf('RX 580'), 'RX 500 series'); assert.equal(seriesOf('RX 9070 XT'), 'RX 9000 series');
  const cat = gpuCatalog([{ g: 'RTX 5060' }, { g: 'RTX 5060' }]);
  const rtx50 = cat.find(b => b.brand === 'NVIDIA').series.find(s => s.name === 'RTX 50 series');
  assert.deepEqual(rtx50.models.map(m => m[0]), ['RTX 5050', 'RTX 5060', 'RTX 5060 Ti', 'RTX 5070', 'RTX 5070 Ti', 'RTX 5080', 'RTX 5090']);
  assert.equal(rtx50.n, 2); assert.equal(rtx50.models.find(m => m[0] === 'RTX 5090')[1], 0);
});

test('graphics card upgrade add-ons are not PCs', () => {
  assert.ok(item('DD Computer System Add nVidia RTX 5060 8GB Gaming Graphics Display').excludeReasons.includes('excluded title'));
  assert.ok(item('RTX Graphic Card Upgrade for our Custom Build Systems').excludeReasons.includes('excluded title'));
  assert.equal(item('Gaming PC Ryzen 7 7800X3D RTX 5070 32GB DDR5 1TB').excluded, false);
});

test('used and refurbished PCs get their own scored tab, priced only against each other', () => {
  const now = new Date('2026-12-07T00:00:00Z');
  const used = item('Gaming PC Ryzen 7 7800X3D RTX 5070 32GB DDR5 1TB SSD used', { condition: 'Used', conditionId: '3000', price: { value: 1200, currency: 'AUD' } });
  assert.equal(used.section, 'used'); assert.equal(used.cond, 'Used');
  assert.equal(item('Gaming PC Ryzen 7 7800X3D RTX 5070 32GB', { condition: 'Seller refurbished', conditionId: '2500' }).cond, 'Refurbished');
  assert.equal(item('Gaming PC Ryzen 7 7800X3D RTX 5070 32GB', { condition: 'Open box', conditionId: '1500' }).section, 'full');
  assert.ok(item('Gaming PC Ryzen 7 RTX 5070', { condition: 'For parts or not working', conditionId: '7000' }).excludeReasons.includes('for parts'));
  const scored = scoreDeals([item('Gaming PC Ryzen 7 7800X3D RTX 5070 32GB DDR5 1TB SSD', { price: { value: 2400, currency: 'AUD' } }), used], [], now);
  assert.equal(scored.find(i => i.section === 'used').medianPrice, 1200); // not dragged up by the new PC's price
  const full = compactDeals(scored), usedTab = compactDeals(scored, [], 'used');
  assert.equal(full.length, 1); assert.equal(usedTab.length, 1); assert.equal(usedTab[0].sec, 'used'); assert.equal(usedTab[0].cond, 'Used');
});
