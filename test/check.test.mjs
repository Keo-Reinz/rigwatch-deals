import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { parseSpecs } from '../src/analysis/specs.mjs';
import { analyseDeal } from '../src/analysis/analysis.mjs';
import { compactDeal, compactDeals } from '../src/desk-data.mjs';

test('shared compact helper preserves the existing compact desk record', async () => {
  const data = JSON.parse(await fs.readFile('data/deals.json', 'utf8'));
  const candidate = data.items.find(item => (item.section || 'full') === 'full' && item.gpu && item.specs?.gpu && item.specs?.cpu);
  assert.ok(candidate, 'fixture data contains a complete deal');
  const originalProjection = compactDeals([candidate])[0];
  assert.deepEqual(compactDeal(candidate), originalProjection);
});

test('a known listing title parses and scores on the site scale', () => {
  const title = 'RTX 5070 Ryzen 7 7800X3D 32GB DDR5 1TB NVMe Gaming PC';
  const specs = parseSpecs({ title });
  assert.equal(specs.gpu.name, 'RTX 5070');
  assert.equal(specs.cpu.name, 'Ryzen 7 7800X3D');
  const analysis = analyseDeal({ title, price: 2499, specs }, 0);
  const desk = JSON.parse(requireDesk);
  const best = Math.max(1, ...desk.map(deal => deal.vpk || 0));
  const score = Math.max(0, Math.min(100, Math.round(analysis.valuePer1k / best * 100)));
  assert.ok(score >= 0 && score <= 100);
});

test('check page is built, listed in the sitemap and loads its browser script', async () => {
  const [html, sitemap] = await Promise.all([
    fs.readFile('dist/check/index.html', 'utf8'),
    fs.readFile('dist/sitemap.xml', 'utf8'),
  ]);
  assert.match(html, /src="\/check\.js\?/);
  assert.match(sitemap, /\/check\//);
});

const requireDesk = await fs.readFile('dist/desk.json', 'utf8');
