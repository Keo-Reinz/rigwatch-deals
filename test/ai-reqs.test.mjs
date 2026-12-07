import test from 'node:test';
import assert from 'node:assert/strict';
import { AI_REQS, aiCheck, aiPcFromDeal } from '../web/ai-reqs.js';

const job = name => AI_REQS.find(j => j.name.includes(name));

test('graphics memory decides fast, slow or not at all', () => {
  const pc8 = { vram: 8, ram: 16, nvidia: true };
  assert.equal(aiCheck(pc8, job('small')).level, 'fast');
  assert.equal(aiCheck(pc8, job('mid-size')).level, 'slow');
  assert.equal(aiCheck(pc8, job('70B')).level, 'no');
  assert.equal(aiCheck(pc8, job('FLUX')).level, 'no');
  assert.equal(aiCheck({ vram: 32, ram: 64, nvidia: true }, job('70B')).level, 'slow');
  assert.equal(aiCheck({ vram: 24, ram: 32, nvidia: true }, job('large')).level, 'fast');
});

test('unknown graphics memory is not guessed, and deals map across', () => {
  assert.equal(aiCheck({ vram: null, ram: 32 }, job('small')).level, 'unknown');
  assert.deepEqual(aiPcFromDeal({ vr: 16, ramGb: 32, g: 'RX 9070 XT' }), { vram: 16, ram: 32, nvidia: false });
  assert.equal(aiPcFromDeal({ vr: 12, ramGb: 0, g: 'RTX 5070' }).nvidia, true);
});

test('AI models page groups PCs by graphics memory and links the filter', async () => {
  const { aiModelsPage } = await import('../src/ai-pages.mjs');
  const deal = (id, vr, p, g) => ({ id: String(id), slug: String(id), p, t: 'PC ' + id, g, c: 'Ryzen 7 7800X3D', ram: '32 GB', ramGb: 32, st: '1 TB SSD', stGb: 1000, gp: 40, cp: 60, vpk: 20, sc: 80, rs: [80, 'Good'], top: 10, known: true, drop: 0, q: [], flags: [], med: p, vr, diy: null, url: 'https://example.test/item', img: '', seller: 'Store', created: '2026-12-06T00:00:00Z' });
  const html = aiModelsPage({ deals: [deal(1, 8, 1500, 'RTX 5060'), deal(2, 16, 2500, 'RTX 5070 Ti'), deal(3, 32, 6000, 'RTX 5090'), deal(4, null, 900, 'Unknown')], summary: { refreshedAt: '2026-12-07T00:00:00Z' }, base: 'https://example.test' });
  assert.match(html, /Best PCs for running AI models in Australia/);
  assert.match(html, /1 with 24 GB\+ · 2 with 16 GB\+ · 2 with 12 GB\+/);
  assert.match(html, /cheapest with 16 GB is \$2,500/);
  assert.doesNotMatch(html, /PC 4</);
});
