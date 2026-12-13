import test from 'node:test';
import assert from 'node:assert/strict';
import { normaliseItem, normaliseItems } from '../src/normalise.mjs';
import { lowRatedListings } from '../src/low-rated.mjs';
import { offerFilter } from '../src/seller-check.mjs';

const raw = (value, feedbackPercentage = 98, feedbackScore = 20) => ({
  itemId: String(value), title: 'Ryzen 7 7700 RTX 5070 32GB Gaming PC model ' + value, _fakeStore: 'Badge',
  seller: { feedbackPercentage, feedbackScore }, price: { value, currency: 'AUD' }
});
test('even a badged eBay shop needs 98% and 20 valid ratings', () => {
  for (const [pct, count, expected] of [[97.99, 20, false], [98, 19, false], [98, 20, true]]) {
    const item = raw(1800, pct, count);
    assert.equal(!normaliseItem(item).excluded, expected);
    assert.equal(lowRatedListings([item], []).length, Number(!expected));
  }
  for (const source of ['feed', 'website']) assert.equal(normaliseItem(raw(1800, 0, 0), new Date(), source).excluded, false);
});
test('both pools reject unsafe amounts, feedback and extreme underpricing before publication', () => {
  const base = [1900, 2000, 2100].map(p => raw(p));
  const kept = normaliseItems(base);
  assert.equal(normaliseItems([...base, raw(800)]).length, 3);
  for (const item of [raw(3000, 100, 4), raw(800, 97), raw('x'), raw(Infinity), raw(1800, 101), raw(1800, 98, 2.2),
    { ...raw(1700), price: { value: 1700, currency: 'USD' } }, { ...raw(1700), price: { value: 1700 } }]) {
    assert.equal(lowRatedListings([item], kept).length, 0);
    assert.equal(normaliseItems([item]).length, 0);
  }
  assert.equal(lowRatedListings([raw(3000, 100, 5)], kept).length, 1);
  const allowed = offerFilter(kept);
  assert.equal(allowed({ ...kept[0], sellerRatings: 19 }), false);
  assert.equal(allowed({ ...kept[0], price: 800, sellerRatings: 10 }, true), false);
});
