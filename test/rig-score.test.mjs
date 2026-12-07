import test from 'node:test';
import assert from 'node:assert/strict';
import { rigScore, rigBand } from '../src/analysis/rig-score.mjs';

test('Rigwatch Score uses fixed anchors, four parts and plain bands', () => {
  const good = rigScore({ price: 1899, typical: 2517, peers: 20, valuePer1k: 19.5, partsTotal: 1484, partsShare: 0.8, coreStated: true, weakSpots: 1, gpu: 'RTX 5060' });
  assert.ok(good.score >= 90 && good.band === 'Excellent');
  assert.match(good.reason, /\$618 under similar RTX 5060 PCs/);
  const poor = rigScore({ price: 5238, typical: 3947, peers: 20, valuePer1k: 5.9, partsTotal: 2600, partsShare: 0.8, coreStated: true, weakSpots: 2, gpu: 'RTX 4060' });
  assert.ok(poor.score < 40 && poor.band === 'Skip');
  // Same inputs give the same score: nothing depends on other listings beyond the typical price.
  assert.deepEqual(rigScore({ price: 1899, typical: 2517, peers: 20, valuePer1k: 19.5, partsTotal: 1484, partsShare: 0.8, coreStated: true, weakSpots: 1 }).score, good.score);
  // Missing market data moves its weight to the other parts instead of counting as zero.
  const thin = rigScore({ price: 1899, typical: 0, peers: 0, valuePer1k: 19.5, partsTotal: 1484, partsShare: 0.8, coreStated: true, weakSpots: 1 });
  assert.equal(thin.parts.market, null);
  assert.ok(thin.score > 60);
  assert.equal(rigScore({ price: 1000, valuePer1k: 0 }), null);
  assert.deepEqual([95, 80, 65, 40].map(rigBand), ['Excellent', 'Good', 'Fair', 'Skip']);
});

test('parts value is omitted unless the core build is stated and stated value reaches 60%', () => {
  const lowShare = rigScore({ price: 2000, valuePer1k: 12, partsTotal: 1500, partsShare: 0.59, coreStated: true });
  assert.equal(lowShare.parts.parts, null);
  assert.match(lowShare.reason, /listing doesn't state enough parts to compare/);
  const missingCore = rigScore({ price: 2000, valuePer1k: 12, partsTotal: 1500, partsShare: 0.9, coreStated: false });
  assert.equal(missingCore.parts.parts, null);
  const enough = rigScore({ price: 2000, valuePer1k: 12, partsTotal: 1500, partsShare: 0.75, coreStated: true });
  assert.notEqual(enough.parts.parts, null);
});
