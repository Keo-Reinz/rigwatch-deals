import test from 'node:test';
import assert from 'node:assert/strict';
import { boxingDate, boxingAnswer } from '../src/boxing-day.mjs';
import { boxingDayDesk } from '../src/desk-page.mjs';
import { compactDeal } from '../src/desk-data.mjs';
import { disclosure } from '../src/shell.mjs';
import { aboutPage } from '../src/render.mjs';

test('Sydney calendar changes at local midnight', () => {
  assert.equal(boxingDate('2026-12-25T12:59:59Z').daysTo, 1);
  assert.equal(boxingDate('2026-12-25T13:00:00Z').status, 'Today is Boxing Day');
  assert.equal(boxingDate('2026-12-26T13:00:00Z').daysTo, -1);
  assert.equal(boxingDate('2027-01-01T00:00:00Z').year, 2026);
});
test('sale page distinguishes lows from comparisons and hides unsupported savings', () => {
  const d = compactDeal({ id: 'a', title: 'Sample PC', price: 1900, gpu: 'RTX 5070', shipping: 0 });
  const good = { ...d, peers: 3, med: 2000, vsDiy: -200, diy: 2100 };
  const low = { ...good, drops: true, drop: 100, previousLow: 2000, priorCount: 1 };
  assert.equal(boxingAnswer(d), 'Not enough price history yet');
  assert.equal(boxingAnswer(good), 'Good price compared with similar PCs');
  assert.equal(boxingAnswer(low), 'Lowest price in 14 days');
  const html = boxingDayDesk({ deals: [d, good, low], summary: { refreshedAt: '2026-12-25T13:00:00Z' }, base: 'https://example.org', bands: [] });
  for (const item of [d, good, low]) assert.ok(html.includes(boxingAnswer(item)));
  assert.doesNotMatch(html, /Friday 26|sales are on|Saves/i);
  assert.ok(html.includes(disclosure) && aboutPage.includes(disclosure));
});
