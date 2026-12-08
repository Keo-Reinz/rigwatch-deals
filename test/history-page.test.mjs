import test from 'node:test';
import assert from 'node:assert/strict';
import { historyEvents } from '../src/history-page.mjs';

test('listing history finds new listings, price changes and listings that stopped appearing', () => {
  const t = h => `2026-12-09T0${h}:00:00.000Z`;
  const row = (id, h, price) => ({ id, price, totalPrice: price, title: `PC ${id}`, gpu: 'RTX 4070', date: t(h) });
  const history = [row('a', 1, 1500), row('b', 1, 2000), row('a', 2, 1400), row('b', 2, 2000), row('c', 2, 900), row('a', 3, 1450), row('c', 3, 900)];
  const events = historyEvents(history, new Date('2026-12-09T04:00:00Z'));
  const kinds = events.map(e => `${e[0]}:${e[2]}`).sort();
  assert.deepEqual(kinds, ['d:a', 'n:c', 'r:b', 'u:a']);
  assert.equal(events.find(e => e[0] === 'r')[1], t(3), 'gone from the first refresh it was missing');
});

test('a big one-off jump from our own search or rule changes becomes one summary line', () => {
  const history = [{ id: 'x', price: 1, totalPrice: 1, title: 'x', gpu: '', date: '2026-12-09T01:00:00.000Z' }];
  for (let i = 0; i < 80; i++) history.push({ id: `n${i}`, price: 1000, totalPrice: 1000, title: 't', gpu: '', date: '2026-12-09T02:00:00.000Z' });
  history.push({ id: 'x', price: 1, totalPrice: 1, title: 'x', gpu: '', date: '2026-12-09T02:00:00.000Z' });
  const events = historyEvents(history, new Date('2026-12-09T03:00:00Z'));
  assert.equal(events.length, 1);
  assert.match(events[0][3], /80 listings added/);
});
