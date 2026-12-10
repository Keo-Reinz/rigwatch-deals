import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GAME_REQS, gameCheck, pcFromDeal } from '../web/game-reqs.js';
import { buildGamePages, gamePageUrls, gameSlug } from '../src/game-pages.mjs';

const makeDeal = (id, p, overrides = {}) => ({
  id, slug: id, p, t: `PC ${id}`, g: 'RTX 5060', c: 'Core i5-12400F', ram: '32 GB', ramGb: 32,
  st: '1 TB SSD', stGb: 1000, gp: 40, cp: 60, vpk: 20, sc: 80, rs: [80, 'Good'],
  top: 10, known: true, drop: 0, q: [], flags: [], med: p, vr: 8, diy: null, url: 'https://example.test/item',
  img: '', seller: 'Store', created: '2026-12-06T00:00:00Z', ...overrides
});
const deals = [makeDeal('cheap', 1200), makeDeal('mid', 1700), makeDeal('high', 2300), makeDeal('unknown', 1000, { g: 'Unknown GPU', gp: 0 })];
const summary = { refreshedAt: '2026-12-06T00:00:00Z' };
const pages = buildGamePages({ deals, summary, base: 'https://rigwatch.example' });

test('every game receives a server-rendered page and official requirements', () => {
  for (const game of GAME_REQS) {
    const page = pages.find(p => p.url === `/games/${gameSlug(game.name)}/`);
    assert.ok(page, `${game.name} page exists`);
    assert.match(page.html, /Official requirements/);
    assert.match(page.html, new RegExp(game.src.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
});

test('cards are drawn only from the appropriate game check tier and never include unknown GPUs', () => {
  for (const game of GAME_REQS) {
    const page = pages.find(p => p.url === `/games/${gameSlug(game.name)}/`);
    const sections = [...page.html.matchAll(/<section class="deals is-list game-deals">([\s\S]*?)<\/section>/g)].map(m => m[1]);
    const recSection = sections[0] || '';
    const minSection = sections[1] || '';
    const recIds = [...recSection.matchAll(/data-id="([^"]+)"/g)].map(m => m[1]);
    const minIds = [...minSection.matchAll(/data-id="([^"]+)"/g)].map(m => m[1]);
    for (const id of recIds) assert.ok(['above', 'rec'].includes(gameCheck(pcFromDeal(deals.find(d => d.id === id)), game).level));
    for (const id of minIds) assert.equal(gameCheck(pcFromDeal(deals.find(d => d.id === id)), game).level, 'min');
    assert.ok(!recIds.includes('unknown'));
    assert.ok(!minIds.includes('unknown'));
  }
});

test('FAQ JSON-LD parses and budget variants require at least three qualifying PCs', () => {
  const page = pages.find(p => p.url === '/games/apex-legends/');
  const json = [...page.html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map(m => m[1]).find(s => s.includes('FAQPage'));
  assert.ok(json);
  const schema = JSON.parse(json);
  assert.equal(schema['@type'], 'FAQPage');
  assert.equal(schema.mainEntity.length, 3);
  assert.ok(!pages.some(p => p.url === '/games/apex-legends/under-1500/'));
  assert.ok(!pages.some(p => p.url === '/games/apex-legends/under-2000/'));
  const threeCheap = buildGamePages({ deals: [makeDeal('a', 1200), makeDeal('b', 1300), makeDeal('c', 1400)], summary, base: 'https://rigwatch.example' });
  assert.ok(threeCheap.some(p => p.url === '/games/apex-legends/under-1500/'));
  assert.ok(threeCheap.some(p => p.url === '/games/apex-legends/under-2000/'));
});

test('sitemap URL list includes the hub, each game page and emitted variants', () => {
  const urls = gamePageUrls(pages);
  assert.ok(urls.includes('/games/'));
  for (const game of GAME_REQS) assert.ok(urls.includes(`/games/${gameSlug(game.name)}/`));
  const sitemap = fs.readFileSync('dist/sitemap.xml', 'utf8');
  for (const url of urls) assert.ok(sitemap.includes(`https://rigwatchdeals.com.au${url}`) || sitemap.includes(`${url}</loc>`), `sitemap contains ${url}`);
});
