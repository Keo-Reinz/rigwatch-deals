import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SHAPES } from '../web/au-map.js';
import { resolveLocation } from '../src/locate.mjs';

const inside = ([x, y], poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const places = JSON.parse(fs.readFileSync(new URL('../web/au-places.json', import.meta.url), 'utf8'));

test('the map outline puts cities and coastal suburbs on land, in the right state', () => {
  const where = { Perth: [115.86, -31.95, 'WA'], Darwin: [130.84, -12.46, 'NT'], Adelaide: [138.6, -34.93, 'SA'], Melbourne: [144.96, -37.81, 'VIC'], Hobart: [147.33, -42.88, 'TAS'],
    Canberra: [149.13, -35.28, 'ACT'], Sydney: [151.21, -33.87, 'NSW'], Brisbane: [153.03, -27.47, 'QLD'], Maroubra: [151.24, -33.94, 'NSW'], Williamstown: [144.89, -37.86, 'VIC'] };
  for (const [name, [lon, lat, st]] of Object.entries(where)) assert.ok(inside([lon, lat], SHAPES[st]), name);
});

test('loosely typed towns still find their place', () => {
  assert.ok(resolveLocation({ city: 'BRISBANE,QLD', stateOrProvince: 'QLD' }, places).ll);
  assert.ok(resolveLocation({ city: 'Maroubra New South Wales', stateOrProvince: 'NSW' }, places).ll);
  assert.equal(resolveLocation({ city: 'Brisbane Salisbury 4107' }, places).llq, 'pc');
  assert.equal(resolveLocation({ city: 'New South Wales', stateOrProvince: 'NSW' }, places).ll, null);
  assert.equal(resolveLocation({ city: 'New South Wales', stateOrProvince: 'NSW' }, places).city, '');
});

test('the home page has the Radar | Map switch and ships the map script', () => {
  const html = fs.readFileSync(new URL('../dist/pcs/index.html', import.meta.url), 'utf8');
  assert.match(html, /data-view="map"/);
  assert.match(html, /id="mapStage"/);
  assert.ok(fs.existsSync(new URL('../dist/au-map.js', import.meta.url)));
});

test('the full map page is built, linked and listed in the sitemap', () => {
  const page = fs.readFileSync(new URL('../dist/map/index.html', import.meta.url), 'utf8');
  assert.match(page, /id="mpMap"/);
  assert.match(page, /data-panel/); // PCs open in the breakdown panel without leaving the map
  assert.ok(!/function panelShell/.test(page));
  assert.ok(fs.existsSync(new URL('../dist/map-page.js', import.meta.url)));
  assert.match(fs.readFileSync(new URL('../dist/sitemap.xml', import.meta.url), 'utf8'), /\/map\/<\/loc>/);
  assert.match(fs.readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8'), /href="\/map\/"/);
  for (const p of ['boxing-day/index.html', 'gpu/rtx-5060/index.html']) assert.ok(!/function panelShell/.test(fs.readFileSync(new URL('../dist/' + p, import.meta.url), 'utf8')), p);
});

test('every page uses the home page top bar, with the check time and ticker', () => {
  for (const p of ['index.html', 'map/index.html', 'calculators/index.html', 'gpu/rtx-5060/index.html', 'check/index.html']) {
    const html = fs.readFileSync(new URL('../dist/' + p, import.meta.url), 'utf8');
    assert.match(html, /<header class="top" id="top">/, p);
    assert.match(html, /class="brand-mark">R</, p);
    assert.ok(!/Checked not checked yet/.test(html), p);
    assert.ok(!/class="site-header"/.test(html), p);
  }
});
