import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { normaliseItems, normaliseItem } from '../src/normalise.mjs';
import { liveEvents } from '../src/history-page.mjs';
import { gpuVerdict, cityLists, underAdvice, nearCity, CITY_MIN } from '../src/collection-pages.mjs';

const fixture = JSON.parse(await fs.readFile('fixtures/ebay-search.json', 'utf8'));

test('loose parts are dropped but whole PCs that name the card memory are kept', () => {
  const base = fixture.itemSummaries[0];
  const titles = {
    part: 'GIGABYTE GeForce RTX 4070 Ti SUPER AERO OC 16GB GDDR6X White',
    upgrade: 'GPU Upgrade to GeForce RTX 3060 12G',
    memory: '*Brand New* Cisco UCS-MR-X16G1RS-H 16GB DDR4-2666 PC4-21300 1Rx4 RDIMM UCS M5',
    pc: 'Gaming PC i5-14400F RTX 5060 8GB GDDR7 16GB DDR5 1TB NVMe SSD Windows 11'
  };
  const kept = normaliseItems(Object.entries(titles).map(([k, title]) => ({ ...base, itemId: 'v1|' + k + '|0', title })), new Date(fixture.checkedAt));
  assert.deepEqual(kept.map(i => i.title), [titles.pc]);
});

const deal = (id, g, p, extra = {}) => ({ id, slug: id, t: `PC ${id}`, g, p, sc: 50, gp: { 'RTX 5060': 40, 'RTX 5070': 55, 'RTX 5080': 75 }[g], hist: [p + 100, p], ll: [-33.9, 151.2], llq: 'town', loc: 'Maroubra, NSW', ...extra });

test('graphics card verdict gives the typical and fair price, the trend and nearby cards', () => {
  const deals = [
    ...[1800, 1900, 2000, 2100].map((p, n) => deal('a' + n, 'RTX 5060', p)),
    ...[2600, 2800, 3000, 3200, 3400].map((p, n) => deal('b' + n, 'RTX 5070', p)),
    ...[4200, 4400, 4600].map((p, n) => deal('c' + n, 'RTX 5080', p))
  ];
  const v = gpuVerdict('RTX 5070', deals, [deal('u1', 'RTX 5070', 2000, { sec: 'used' })]);
  assert.match(v.html, /Typical price: \$3,000 across 5 new RTX 5070 PCs/);
  assert.match(v.html, /Most sell for \$2,800 to \$3,200/);
  assert.match(v.html, /Price trend: down/);
  assert.match(v.html, /RTX 5060<\/a> PCs are about 27% slower and typically cost \$1,000 less/);
  assert.match(v.html, /RTX 5080<\/a> PCs are about 36% faster/);
  assert.match(v.html, /1 used or refurbished RTX 5070 PC from \$2,000/);
  assert.match(v.faq[0][0], /fair price for an RTX 5070/);
});

test('city pages need enough nearby listings and ignore state-only locations', () => {
  const sydney = Array.from({ length: CITY_MIN }, (_, n) => deal('s' + n, 'RTX 5060', 2000));
  const vague = deal('v', 'RTX 5060', 2000, { llq: 'area' });
  assert.equal(nearCity([vague], [-33.87, 151.21]).length, 0);
  const cities = cityLists(sydney.slice(0, CITY_MIN - 1), []);
  assert.equal(cities.length, 0);
  const ok = cityLists(sydney, []);
  assert.deepEqual(ok.map(c => c.slug), ['sydney']);
});

test('low budgets point to used PCs when few new ones exist', () => {
  const lines = underAdvice(1000, [deal('n', 'RTX 5060', 950)], [deal('u', 'RTX 5060', 800, { sec: 'used' })]);
  assert.match(lines.join(' '), /Best used PC under \$1,000/);
  assert.match(lines.join(' '), /most good-value PCs are used/);
});

test('section 3 boards: every card in release order and up to 20 ranked PCs', async () => {
  const { marketPulse, leaderboard, GPU_RELEASES } = await import('../web/boards.js');
  const pcs = Array.from({ length: 30 }, (_, n) => ({ id: 'p' + n, slug: 'p' + n, t: 'PC ' + n, g: n % 2 ? 'RTX 5060' : 'RTX 3060', p: 1500 + n * 10, sc: 80, vpk: 30 - n / 2 }));
  const html = marketPulse(pcs), tags = [...html.matchAll(/gpu-tag[^>]*>([^<]+)</g)].map(m => m[1]);
  assert.deepEqual(tags, GPU_RELEASES.map(([g]) => g));
  assert.ok(tags.indexOf('RTX 5060') < tags.indexOf('RTX 3060'));
  assert.match(html, /RTX 4090<\/span>\s*<div class="mp-track"[^>]*><\/div>\s*<div class="mp-v"><b>–<\/b>no listings/);
  assert.equal((leaderboard(pcs).match(/class="lb-row/g) || []).length, 20);
  assert.doesNotMatch(leaderboard([{ ...pcs[0], lr: 1 }]), /lb-row/);
});

test('whole-category sweep keeps gaming PCs at any price and leaves office PCs out', () => {
  const now = new Date('2026-12-10T00:00:00Z');
  const base = { itemId: 'v1|1|0', price: { value: '18500', currency: 'AUD' }, condition: 'Used', conditionId: '3000', seller: { username: 'x', feedbackPercentage: '100', feedbackScore: 102 }, itemLocation: { country: 'AU', city: 'Cairns', stateOrProvince: 'QLD' }, _rigwatchCategory: 'desktop', _wide: true };
  const top = normaliseItem({ ...base, title: 'High end Custom Built gaming PC 96gb ram, astral 5090 OC Ryzen7 9850X3D' }, now);
  assert.deepEqual(top.excludeReasons, []);
  const office = normaliseItem({ ...base, itemId: 'v1|2|0', price: { value: '450', currency: 'AUD' }, title: 'HP ProDesk 600 G6 Intel i5-10500 16GB 512GB SSD Windows 11' }, now);
  assert.ok(office.excludeReasons.includes('not a gaming PC'));
  const office2 = normaliseItem({ ...base, itemId: 'v1|3|0', _wide: undefined, price: { value: '450', currency: 'AUD' }, title: 'HP ProDesk 600 G6 Intel i5-10500 16GB 512GB SSD Windows 11' }, now);
  assert.ok(!office2.excludeReasons.includes('not a gaming PC'));
  for (const title of ['MSI EdgeMesa N AI+ NVIDIA RTX Spark N1X AI Supercomputer', '128GB DDR5 ECC RAM 1TB SSD NVIDIA RTX A1000 8GB VRAM Xeon w3-2423', 'HP BV2R4PT Z2 TWR G1i , U9-285K, 64GB, 1TB SSD, RTX 4000 Ada 20GB'])
    assert.ok(normaliseItem({ ...base, title }, now).excludeReasons.includes('workstation'), title);
});

test('live notices data: recent changes only, with slug, score and photo for live PCs', () => {
  const since = '2026-12-10T00:00:00.000Z';
  const events = [
    ['n', '2026-12-10T01:00:00.000Z', 'v1|111|0', 'New PC', 'RTX 5070', null, 2000],
    ['r', '2026-12-10T01:00:00.000Z', 'v1|222|0', 'Gone PC', 'RTX 5060', 1500, null],
    ['d', '2026-12-09T20:00:00.000Z', 'v1|111|0', 'Old drop', 'RTX 5070', 2100, 2000],
    ['b', '2026-12-10T01:00:00.000Z', '', '40 listings added', '', null, null],
    ['n', '2026-12-10T01:00:00.000Z', 'v1|333|0', 'Never shown', 'RTX 5070', null, 900]];
  const byId = new Map([['v1|111|0', { slug: '111', rs: [91], img: 'https://i.ebayimg.com/x.jpg' }]]);
  assert.deepEqual(liveEvents(events, byId, since), [
    ['n', '2026-12-10T01:00:00.000Z', 'v1|111|0', 'New PC', 'RTX 5070', null, 2000, '111', true, 91, 'https://i.ebayimg.com/x.jpg'],
    ['r', '2026-12-10T01:00:00.000Z', 'v1|222|0', 'Gone PC', 'RTX 5060', 1500, null, '222', false, null, null]]);
});

test('Telegram button stays hidden until a t.me link is set', async () => {
  const { setTopBar, telegramButton } = await import('../src/shell.mjs');
  setTopBar({});
  assert.equal(telegramButton(), '');
  setTopBar({ telegram: 'https://example.com/x' });
  assert.equal(telegramButton(), '');
  setTopBar({ telegram: 'https://t.me/rigwatchdeals' });
  assert.match(telegramButton('tg-foot'), /href="https:\/\/t\.me\/rigwatchdeals".*Get deal alerts on Telegram/);
  setTopBar({});
});

test('home page Boxing Day line shows only from 1 December to 7 January', async () => {
  const { boxingLine } = await import('../src/home-deck.mjs');
  assert.match(boxingLine('2026-12-10T00:00:00Z'), /boxing-day/);
  assert.match(boxingLine('2027-01-05T00:00:00Z'), /check a sale price/);
  assert.equal(boxingLine('2026-11-20T00:00:00Z'), '');
  assert.equal(boxingLine('2027-01-20T00:00:00Z'), '');
});

test('sold archive records vanished PCs, ignores mass removals and keeps 30 days', async () => {
  const { updateSold, closestLive, SOLD_BULK } = await import('../src/sold.mjs');
  const pc = (id, g, p) => ({ id: `v1|${id}|0`, slug: String(id), t: `PC ${id}`, g, p, sc: 80 });
  const t0 = new Date('2026-12-10T00:00:00Z'), t1 = new Date('2026-12-10T00:45:00Z');
  const a = updateSold({}, [pc(1, 'RTX 5070', 2000), pc(2, 'RTX 5070', 2100)], t0);
  const b = updateSold(a, [pc(2, 'RTX 5070', 2100)], t1);
  assert.deepEqual(b.sold.map(s => s.slug), ['1']);
  assert.equal(b.sold[0].gone, t1.toISOString());
  const relisted = updateSold(b, [pc(1, 'RTX 5070', 2000), pc(2, 'RTX 5070', 2100)], new Date('2026-12-10T01:30:00Z'));
  assert.equal(relisted.sold.length, 0);
  const old = updateSold(b, [pc(2, 'RTX 5070', 2100)], new Date('2027-01-12T00:00:00Z'));
  assert.equal(old.sold.length, 0);
  const many = Array.from({ length: SOLD_BULK + 1 }, (_, i) => pc(100 + i, 'RTX 5060', 1500));
  const bulk = updateSold(updateSold({}, many, t0), [], t1);
  assert.equal(bulk.sold.length, 0); assert.equal(bulk.skipped, SOLD_BULK + 1);
  const near = closestLive({ id: 'x', g: 'RTX 5070', p: 2000 }, [pc(3, 'RTX 5070', 2600), pc(4, 'RTX 5070', 2050), pc(5, 'RTX 5060', 1900)]);
  assert.deepEqual(near.map(d => d.slug), ['4', '3', '5']);
});

test('price history keeps both ends of price intervals, for 30 days', async () => {
  const { updateHistory } = await import('../src/history.mjs');
  const row = (date, price) => ({ id: 'a', price, totalPrice: price, title: 'PC', gpu: 'RTX 5070', date });
  const hist = [row('2026-11-01T00:00:00Z', 900), row('2026-12-01T00:00:00Z', 1000), row('2026-12-02T00:00:00Z', 1000), row('2026-12-03T00:00:00Z', 950), row('2026-12-04T00:00:00Z', 950)];
  const out = updateHistory(hist, [{ id: 'a', price: 950, title: 'PC', gpu: 'RTX 5070' }], new Date('2026-12-05T00:00:00Z'));
  assert.deepEqual(out.map(r => [r.date.slice(0, 10), r.price]), [['2026-12-01', 1000], ['2026-12-02', 1000], ['2026-12-03', 950], ['2026-12-05', 950]]);
});

test('Telegram plan: first run posts the daily list only, then high scorers, 3 a day, and marks gone posts', async () => {
  const { plan, newDealText, dailyText, NEW_PER_DAY } = await import('../src/telegram-post.mjs');
  const pc = (n, s, sec) => ({ id: `v1|${n}|0`, slug: String(n), t: `PC ${n} <b>`, p: 2000 + n, g: 'RTX 5070', rs: [s, 'Excellent', 0, 0, 0, 0, 'Cheap for its card.'], ...(sec ? { sec } : {}) });
  const morning = new Date('2026-12-10T22:00:00Z'); // 9 am in Sydney
  const first = plan({}, [pc(1, 95), pc(2, 70)], morning);
  assert.equal(first.daily, true); assert.equal(first.fresh.length, 0);
  const deals = [pc(1, 95), pc(3, 96), pc(4, 92), pc(5, 91), pc(6, 99), pc(7, 89), pc(8, 97, 'laptop')];
  const next = plan({ seen: first.seen, lastDaily: '11/12/2026', posted: {} }, deals, morning);
  assert.equal(next.daily, false);
  assert.deepEqual(next.fresh.map(d => d.slug), ['6', '3', '4'].slice(0, NEW_PER_DAY));
  const gone = plan({ seen: next.seen, lastDaily: '11/12/2026', posted: { 'v1|6|0': { kind: 'new', at: morning.toISOString(), msg: 9 } } }, deals.filter(d => d.slug !== '6'), morning);
  assert.deepEqual(gone.gone, ['v1|6|0']);
  const text = newDealText(pc(6, 99), 'https://x.au');
  assert.match(text, /Rigwatch Score 99\/100/); assert.match(text, /&lt;b&gt;/); assert.match(text, /https:\/\/x\.au\/deal\/6\//); assert.doesNotMatch(text, /ebay\./i);
  assert.match(dailyText(deals, 'https://x.au', morning), /^<b>Best-value gaming PCs right now<\/b>/);
});
