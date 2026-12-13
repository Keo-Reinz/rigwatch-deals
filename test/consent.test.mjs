import test from 'node:test';
import assert from 'node:assert/strict';
import { lowerRatedAccess } from '../web/lower-rated.js';
import { bestPick, init } from '../web/shortlist.js';
import { leaderboard, marketPulse } from '../web/boards.js';
import { dealDesk, ticker } from '../src/desk-page.mjs';

const high = { id: 'hidden', slug: 'hidden', t: 'PRIVATE OFFER', g: 'PRIVATE GPU', lr: 1, sc: 100, vpk: 99, url: 'https://example.org/seller' };
test('fresh visits, decline, acceptance, revocation and late responses', async () => {
  let calls = 0;
  const visit = () => lowerRatedAccess(async () => { calls++; return { ok: true, json: async () => [high] }; });
  const access = visit();
  access.reset();
  assert.deepEqual(access.rows, []);
  assert.equal(calls, 0);
  assert.deepEqual(await access.accept(), [high]);
  assert.deepEqual(visit().rows, []);
  access.reset();
  assert.deepEqual(access.rows, []);
  const late = access.accept();
  access.reset();
  await late;
  assert.deepEqual(access.rows, []);
});
test('the highest score stays out of recommendations and the static detail page', () => {
  const list = [high, { sc: 80 }, { sc: 40 }];
  assert.equal(bestPick(list).sc, 80);
  assert.equal(bestPick(list.slice(0, 2)), null);
  const html = dealDesk(high, [high], {}, 'https://example.org');
  assert.match(html, /noindex/);
  assert.match(html, /Back to reliable sellers/);
  assert.doesNotMatch(html + ticker([], { tick: ['hidden'] }, { hidden: high }) + leaderboard([high]) + marketPulse([high]), /PRIVATE|example.org\/seller|class="buy-bar"/);
});

test('restored watch and shared compare hide saved titles until acceptance and on opt-out', async t => {
  const item = { ...high, p: 2000, hist: [], q: [], sc: 100, rs: [100, 'Excellent'] };
  let requests = 0, accept = false;
  const access = lowerRatedAccess(async () => { requests++; return { ok: true, json: async () => [item] }; });
  globalThis.confirm = () => accept;
  globalThis.location = { search: '?pcs=hidden' };
  t.mock.method(globalThis, 'fetch', async url => ({ ok: url === '/sold.json', json: async () => [] }));
  const ctx = { watches: { hidden: { t: 'SECRET SNAPSHOT' } }, access, hideRestricted: () => access.reset(),
    sync() {}, saveWatches() {}, loadAll: async () => [] };
  for (const page of ['watch', 'compare']) {
    let gate;
    const root = { dataset: { shortlist: page }, before(node) { gate = node; }, addEventListener() {},
      querySelector() { return { addEventListener() {} }; }, querySelectorAll() { return []; } };
    globalThis.document = { querySelector: () => root, createElement: () => ({}) };
    const before = requests;
    await init(ctx);
    accept = false;
    await gate.onclick();
    assert.equal(requests, before);
    assert.doesNotMatch(root.innerHTML, /PRIVATE|SECRET|example.org/);
    accept = true;
    await gate.onclick();
    assert.equal(requests, before + 1);
    assert.match(root.innerHTML, /lr-mark/);
    assert.match(root.innerHTML, /PRIVATE OFFER/);
    await gate.onclick();
    assert.doesNotMatch(root.innerHTML, /PRIVATE|SECRET|example.org/);
  }
});
