import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreDeals, productLine } from '../src/scorer.mjs';

const now = new Date('2026-12-06T00:00:00Z');
const item = (id, title, price) => ({ id, title, price, gpu: 'RTX 4060', condition: 'New', currency: 'AUD', url: 'https://www.ebay.com.au/itm/' + id });

test('productLine spots big-brand prebuilt lines but not part makers', () => {
  assert.equal(productLine('Dell Tower Plus EBT2250 Ultra 9 285 1TB SSD 32GB RAM RTX 4060'), 'dell');
  assert.equal(productLine('HP OMEN 35L Gaming Desktop RTX 5070'), 'omen');
  assert.equal(productLine('Ryzen 7 RTX 5070 MSI B650 32GB Gaming PC'), null);
  assert.equal(productLine('Custom gaming PC i5 RTX 4060 16GB'), null);
});

test('one brand line with many variants counts once in the typical price', () => {
  const custom = [
    item('1', 'Intel i5 12400F 16GB RAM 512GB SSD RTX 4060 Gaming PC', 1699),
    item('2', 'AMD Ryzen 7 5700X 16GB RAM 512GB SSD RTX 4060 Gaming PC', 2099),
    item('3', 'Custom gaming PC i9 12th gen RTX 4060 32GB RAM', 2033),
  ];
  const dell = [3188, 3795, 3947, 4099, 4251, 4403, 4554, 4706, 5162].map((p, k) =>
    item('d' + k, `Dell Tower Plus EBT2250 Ultra ${k % 2 ? 9 : 7} 2${k}5 ${k + 1}TB SSD 32GB RAM RTX 4060`, p));
  const scored = scoreDeals([...custom, ...dell], [], now);
  const typical = scored.find(d => d.id === '1').medianPrice;
  // Four votes: 1699, 2033, 2099 and the Dell line's median (4099). Before, the nine Dell listings made it about $3,950.
  assert.ok(typical > 2000 && typical < 3200, `typical was ${typical}`);
});
