import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const htmlAt = route => readFileSync(join('dist', route, 'index.html'), 'utf8');
const readDist = file => readFileSync(join('dist', file), 'utf8');
const subpages = route => readdirSync(join('dist', route), { withFileTypes: true })
  .filter(entry => entry.isDirectory()).map(entry => join(route, entry.name));
const cards = html => [...html.matchAll(/<article class="card deal-card[^>]*>/g)].map(match => match[0]);

function assertCatalog(html) {
  assert.match(html, /<section id="all" [^>]*data-kind=/);
  for (const id of ['bandSeg', 'nearControl', 'price', 'vram', 'sort', 'q2', 'gpuPick', 'viewSeg', 'stateChips', 'moreRow']) {
    assert.ok(html.includes(`id="${id}"`), `Missing catalog control: ${id}`);
  }
  const all = cards(html);
  assert.equal(all.filter(card => !/\shidden>$/.test(card)).length, Math.min(25, all.length));
  assert.ok(all.every(card => card.includes(' data-src="')));
}

test('/pcs/ renders the radar and a catalog and appears in the sitemap', () => {
  const html = htmlAt('pcs');
  assertCatalog(html);
  assert.match(html, /<canvas id="radar"/);
  assert.match(html, /rel="canonical" href="https:\/\/[^"]+\/pcs\/"/);
  assert.match(html, /href="#all"/);
  assert.match(readDist('sitemap.xml'), /<loc>https:\/\/[^<]+\/pcs\/<\/loc>/);
});

test('/laptops/ renders laptop tabs, budget, screen and a table switch', () => {
  const html = htmlAt('laptops');
  assertCatalog(html);
  assert.match(html, /id="secTabs"/);
  for (const key of ['lt1', 'lt15', 'lt2', 'lt25', 'gt25']) assert.ok(html.includes(`value="${key}"`));
  assert.match(html, /id="screen" aria-label="Screen size"/);
  assert.match(html, /data-view="table"/);
  assert.doesNotMatch(html, /data-table-row/);
  assert.match(html, /Show more laptops/);
  assert.doesNotMatch(html, /id="lrSwitch"|value="vsdiy"|data-laptop-filter/);
  assert.ok(cards(html).every(card => card.includes(' data-screen="')));
});

test('GPU pages and generated city and store pages use the shared catalog', () => {
  const gpuPages = subpages('gpu');
  assert.ok(gpuPages.length);
  for (const route of gpuPages) {
    const html = htmlAt(route);
    assertCatalog(html);
    assert.match(html, /href="\/pcs\/">All deals<\/a>/);
  }
  const sitemap = readDist('sitemap.xml');
  for (const [, route] of sitemap.matchAll(/<loc>https:\/\/[^/]+\/(city\/[^/]+)\/<\/loc>/g)) {
    assertCatalog(htmlAt(route));
  }
  const listings = [...JSON.parse(readDist('desk.json')), ...JSON.parse(readDist('desk-used.json'))];
  const stores = listings.filter(d => d.known && d.seller && (!d.sec || ['used', 'laptop'].includes(d.sec)));
  const storeRoutes = new Set(stores.map(d => {
    const slug = d.storeSlug || d.seller.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return `store/${slug}${d.sec === 'laptop' ? '/laptops' : ''}`;
  }));
  for (const route of storeRoutes) {
    const html = htmlAt(route);
    assertCatalog(html);
    assert.match(html, /name="robots" content="noindex"/);
    assert.doesNotMatch(html, /id="src"/);
  }
});

test('catalog links in src and web use /pcs/ outside the storefront', () => {
  for (const dir of ['src', 'web']) {
    for (const file of readdirSync(dir, { recursive: true })) {
      if (file.split(/[\\/]/).includes('vendor') || /(?:^|[\\/])storefront\./.test(file) || !/\.m?js$/.test(file)) continue;
      assert.doesNotMatch(readFileSync(join(dir, file), 'utf8'), /(?<![\w./])\/(?:#all\b|\?[^"'\x60\r\n]*#all\b)/, file);
    }
  }
});
