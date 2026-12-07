import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME_REQS, gameCheck, pcFromDeal } from '../web/game-reqs.js';
import { GPUS, CPUS } from '../src/analysis/parts-data.mjs';

const find = name => GAME_REQS.find(g => g.name === name);

test('table has 29 games, each with an official https source and sane numbers', () => {
  assert.equal(GAME_REQS.length, 29);
  assert.equal(new Set(GAME_REQS.map(g => g.name)).size, 29);
  for (const g of GAME_REQS) {
    assert.match(g.src, /^https:\/\/(store\.steampowered\.com|support\.|en\.help\.roblox\.com|www\.epicgames\.com\/help\/|www\.minecraft\.net\/)/, g.name);
    for (const tier of [g.min, g.rec].filter(Boolean)) {
      assert.ok(tier.gpu > 0 && tier.cpu > 0 && tier.ram > 0, g.name);
      assert.ok(tier.gpuText && tier.cpuText, g.name);
    }
    if (g.rec) assert.ok(g.rec.gpu >= g.min.gpu && g.rec.cpu >= g.min.cpu && g.rec.ram >= g.min.ram, `${g.name} recommended is at least minimum`);
  }
});

test('an RTX 5060 PC with a Core i5-12400 and 16 GB meets recommended for most games', () => {
  const pc = { gpu: 37, cpu: 61, ram: 16 };
  assert.equal(gameCheck(pc, find('Cyberpunk 2077')).level, 'min'); // recommended asks for a Core i7-12700
  assert.deepEqual(gameCheck(pc, find('Cyberpunk 2077')).short, ['Processor']);
  assert.equal(gameCheck(pc, find('Palworld')).level, 'min'); // recommended asks for 32 GB
  assert.equal(gameCheck(pc, find('League of Legends')).level, 'above');
  assert.equal(gameCheck(pc, find('Counter-Strike 2')).label, 'Well above recommended');
  const rec = GAME_REQS.filter(g => ['above', 'rec'].includes(gameCheck(pc, g).level)).length;
  assert.ok(rec >= 21, `got ${rec}`);
});

test('a weak PC falls below minimum and says why', () => {
  const r = gameCheck({ gpu: 6, cpu: 20, ram: 8 }, find('Battlefield 6'));
  assert.equal(r.level, 'below');
  assert.deepEqual(r.short, ['Graphics', 'Processor', 'Memory']);
});

test('parts the listing does not state are skipped, not failed', () => {
  const r = gameCheck({ gpu: 37, cpu: null, ram: 0 }, find('Elden Ring'));
  assert.equal(r.level, 'above');
  assert.deepEqual(r.unknown, ['processor', 'memory']);
  assert.equal(gameCheck({ gpu: null, cpu: 61, ram: 16 }, find('Elden Ring')).level, 'unknown');
  assert.deepEqual(pcFromDeal({ gp: 37, cp: 0 }), { gpu: 37, cpu: null, ram: 0 });
});

test('requirement scores match our own parts data where we have the part', () => {
  for (const [key, v] of [['rtx 3060', 25], ['rtx 3060 ti', 33], ['rx 6700 xt', 35], ['rx 6600 xt', 27], ['rx 6600', 24], ['gtx 1660 super', 15], ['gtx 1650', 10]]) assert.equal(GPUS[key]?.perf, v, key);
  const cpu = re => Object.values(CPUS).find(c => re.test(c.name))?.perf;
  assert.equal(cpu(/12400$/), 61);
  assert.equal(cpu(/12700$/), 70);
  assert.equal(find('Palworld').rec.cpu, 56); // the Ryzen 5 5600X is the lower of its two options
  assert.equal(find('Cyberpunk 2077').rec.cpu, 70);
});
