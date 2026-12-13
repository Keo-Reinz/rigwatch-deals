import test from 'node:test';
import assert from 'node:assert/strict';
import { updateHistory } from '../src/history.mjs';
import { historyEvents, liveEvents } from '../src/history-page.mjs';
import { scoreDeals } from '../src/scorer.mjs';
import { compactDeal } from '../src/desk-data.mjs';

const now = new Date('2026-12-26T01:00:00Z');
const at = days => new Date(+now - days * 86400000);
const item = { id: 'offer', title: 'Gaming PC RTX 5070', gpu: 'RTX 5070', shipping: 60 };
for (const [price, drops] of [[1900, true], [1901, false]]) test('delivered $2000 to $' + price + ' survives rebuilds', () => {
  let history = updateHistory([], [{ ...item, price: 1940 }], at(1));
  const current = { ...item, price: price - 60 };
  for (let pass = 0; pass < 3; pass++) {
    const [scored] = scoreDeals([current], history, now);
    assert.equal(scored.drops, drops);
    assert.equal(scored.previousLow, 2000);
    assert.equal(scored.dropAmount, drops ? 100 : 0);
    assert.deepEqual(scored.priceHistory, [2000, price]);
    const card = compactDeal(scored);
    assert.equal(card.drops, drops);
    history = updateHistory(history, [scored], now);
    const events = historyEvents(history, now);
    assert.equal(events.length, 1);
    assert.equal(events[0][0], drops ? 'd' : 'c');
    assert.equal(liveEvents(events, new Map([[item.id, card]]), at(2).toISOString()).length, Number(drops));
  }
});
test('prior window includes day 14 and ignores older, future and duplicate readings', () => {
  const history = [15, 14, 14, 0, -1].map(days => ({ id: item.id, price: days === 14 ? 2000 : 1000, date: at(days).toISOString() }));
  const [scored] = scoreDeals([{ ...item, price: 1840 }], history, now);
  assert.equal(scored.drops, true);
  assert.equal(scored.priorCount, 1);
  assert.deepEqual(scored.priceHistory, [2000, 1900]);
});
