import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { normaliseItem } from '../src/normalise.mjs';
import { compactDeal } from '../src/analysis/compact-deal.mjs';
import { haversineKm, normaliseState, resolveLocation } from '../src/locate.mjs';

const places = [
  ['2150','Parramatta','NSW',-33.81,151.01], ['2151','North Parramatta','NSW',-33.79,151.02],
  ['3000','Melbourne','VIC',-37.81,144.96], ['2000','Sydney','NSW',-33.87,151.21]
];

test('location coordinates resolve by postcode, town, masked area, then state only', () => {
  assert.equal(resolveLocation({ postcode:'2150', state:'New South Wales' }, places).llq, 'pc');
  assert.equal(resolveLocation({ postcode:'2150' }, places).state, 'NSW');
  assert.deepEqual(resolveLocation({ city:'parramatta', state:'NSW' }, places).ll, [-33.81,151.01]);
  assert.equal(resolveLocation({ postcode:'21**', state:'NSW' }, places).llq, 'area');
  assert.equal(resolveLocation({ state:'NSW' }, places).ll, null);
});

test('distance and Australian state names normalise', () => {
  assert.ok(Math.abs(haversineKm([-33.8688,151.2093],[-37.8136,144.9631]) - 714) / 714 < .02);
  assert.equal(normaliseState('Queensland'),'QLD');
  assert.equal(normaliseState('New South Wales'),'NSW');
});

test('seller threshold accepts 20 ratings at 98 percent and rejects weaker feedback', async () => {
  const fixture = JSON.parse(await fs.readFile('fixtures/ebay-search.json','utf8')).itemSummaries[0];
  const accepted = normaliseItem({ ...fixture, _fakeStore:'', seller:{ feedbackPercentage:'98.0', feedbackScore:20 } });
  const rejected = normaliseItem({ ...fixture, _fakeStore:'', seller:{ feedbackPercentage:'97.9', feedbackScore:5000 } });
  const tooFew = normaliseItem({ ...fixture, _fakeStore:'', seller:{ feedbackPercentage:'100', feedbackScore:19 } });
  assert.equal(accepted.excluded,false);
  assert.equal(accepted.sellerRatings,20);
  assert.equal(accepted.sellerLabel, undefined); // "Established seller" needs 100+ ratings
  assert.equal(rejected.excluded,true);
  assert.equal(tooFew.excluded,true);
});

test('compact deals expose only state and resolved location data, not seller identity', async () => {
  const fixture = JSON.parse(await fs.readFile('fixtures/ebay-search.json','utf8')).itemSummaries[0];
  const item = normaliseItem({ ...fixture, itemLocation:{ city:'Parramatta',stateOrProvince:'NSW',postalCode:'2150',country:'AU' } });
  const compact = compactDeal({ ...item, score:80, medianPrice:2200, valuePer1k:10 }, [item], 0, places);
  assert.equal(compact.st,'NSW'); assert.equal(compact.loc,'Parramatta, NSW');
  assert.deepEqual(compact.ll,[-33.81,151.01]); assert.equal(compact.llq,'pc');
  assert.equal(compact.seller,'PC Case Gear');
  assert.doesNotMatch(JSON.stringify(compact), /username|sellerId|sellerName/i);
});

test('a postcode masked to one digit gives the state only, never a guessed point', async () => {
  const { resolveLocation } = await import('../src/locate.mjs');
  const places = [['4000', 'Brisbane City', 'QLD', -27.47, 153.02], ['4500', 'Strathpine', 'QLD', -27.3, 152.99], ['4870', 'Cairns', 'QLD', -16.92, 145.77]];
  assert.deepEqual(resolveLocation({ postalCode: '4***' }, places), { state: 'QLD', city: '', postcode: '4***', ll: null, llq: null });
  assert.equal(resolveLocation({ postalCode: '4***', city: 'Strathpine' }, places).llq, 'town');
  assert.equal(resolveLocation({ city: 'Brisbane', stateOrProvince: 'Queensland' }, places).llq, 'town');
});
